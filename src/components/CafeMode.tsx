import React, { useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, Volume2, RotateCcw, Sparkles } from 'lucide-react';
import type {
  AppSettings,
  CharacterEmotion,
  CharacterId,
  ChatMessage,
  HintOption,
  PraiseRecord,
} from '../types';
import { CAFE_INITIAL_HINTS, CAFE_VISUAL_ITEMS, CHARACTERS } from '../data/curriculum';
import { ensureAudioUnlocked, sfx, stopCurrentSpeech, WavVoiceRecorder } from '../utils/audio';
import { sendVoiceOrTextTurn, speakCharacterLine } from '../utils/aiClient';
import { CharacterStage } from './CharacterStage';
import { MicButton } from './MicButton';

interface CafeModeProps {
  character: CharacterId;
  settings: AppSettings;
  equippedEmojis: string[];
  onEarnStars: (stars: number, record: PraiseRecord) => void;
  onBack: () => void;
}

export const CafeMode: React.FC<CafeModeProps> = ({
  character,
  settings,
  equippedEmojis,
  onEarnStars,
  onBack,
}) => {
  const charInfo = CHARACTERS[character];
  const initialEn = `Welcome to Starlight Café, ${settings.childName || 'Little Star'}! Do you want a strawberry cupcake or boba tea?`;
  const initialZh = `歡迎來到星光魔法甜點屋！妳想點草莓杯子蛋糕，還是珍珠奶茶呢？`;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: initialEn,
      zh: initialZh,
      timestamp: Date.now(),
    },
  ]);
  const [hints, setHints] = useState<HintOption[]>(CAFE_INITIAL_HINTS);
  const [trayItems, setTrayItems] = useState<string[]>(['cupcake']);
  const [emotion, setEmotion] = useState<CharacterEmotion>('loving');
  const [praiseBadge, setPraiseBadge] = useState<string>('🎀 星光甜點屋營業中！');
  const [isRecording, setIsRecording] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [micError, setMicError] = useState('');

  const recorderRef = useRef(new WavVoiceRecorder());
  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  const speakLine = async (text: string) => {
    setIsSpeaking(true);
    try {
      await speakCharacterLine(text, character, settings);
    } finally {
      setIsSpeaking(false);
    }
  };

  const processTurn = async (payload: { audioBase64?: string; textInput?: string }) => {
    setIsThinking(true);
    try {
      const traySummary = trayItems
        .map((id) => CAFE_VISUAL_ITEMS[id]?.label || id)
        .join(', ');

      const result = await sendVoiceOrTextTurn({
        audioBase64: payload.audioBase64,
        textInput: payload.textInput,
        character,
        mode: 'cafe',
        sceneContext: `Magic Starlight Dessert Café roleplay! Current treats on our magic tray: [${traySummary}]. Invite her to customize flavors, colors (pink/purple/rainbow), toppings, drinks, or tell you how yummy it is!`,
        history: messages,
        settings,
      });

      sfx.playSparkle();
      confetti({
        particleCount: 65,
        spread: 75,
        origin: { y: 0.62 },
        colors: ['#f472b6', '#c084fc', '#fde047', '#5eead4'],
      });

      if (result.cafe_item && result.cafe_item !== 'none' && CAFE_VISUAL_ITEMS[result.cafe_item]) {
        setTrayItems((prev) => [...prev.slice(-7), result.cafe_item]);
      }

      setEmotion(result.emotion || 'cheering');
      setPraiseBadge(`${result.praise_title} +${result.stars_earned}⭐`);
      setHints(result.next_hints);

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: result.heard_text || payload.textInput || '✨ (Magic Voice!)',
        timestamp: Date.now(),
      };
      const botMsg: ChatMessage = {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: result.reply_english,
        zh: result.reply_zh,
        praiseTitle: result.praise_title,
        starsEarned: result.stars_earned,
        timestamp: Date.now() + 1,
      };
      setMessages((prev) => [...prev, userMsg, botMsg]);

      onEarnStars(result.stars_earned, {
        id: `${Date.now()}-${Math.random()}`,
        timestamp: Date.now(),
        mode: 'cafe',
        character,
        childSaid: userMsg.text,
        englishUsed: result.english_used || userMsg.text,
        praiseTitle: result.praise_title,
        parentTipZh: result.praise_zh_for_parent,
        stars: result.stars_earned,
      });

      await speakLine(result.reply_english);
    } finally {
      setIsThinking(false);
    }
  };

  const handleToggleMic = async () => {
    await ensureAudioUnlocked();
    stopCurrentSpeech();
    setMicError('');

    if (!isRecording) {
      try {
        sfx.playRecordStart();
        await recorderRef.current.start((vol) => setVolume(vol));
        setIsRecording(true);
      } catch {
        setMicError('麥克風尚未授權！請先允許 Safari 麥克風權限，或直接點選下方「魔法提示氣泡」唸給爸媽聽再送出喔！');
      }
      return;
    }

    setIsRecording(false);
    setVolume(0);
    const { base64Wav, durationSec } = recorderRef.current.stop();
    if (durationSec < 0.25) {
      return;
    }

    await processTurn({
      audioBase64: settings.demoMode ? undefined : base64Wav,
      textInput: settings.demoMode ? hints[0]?.english || 'Strawberry cupcake, please!' : undefined,
    });
  };

  const handleResetOrder = async () => {
    await ensureAudioUnlocked();
    sfx.playPop();
    setTrayItems(['cupcake']);
    setHints(CAFE_INITIAL_HINTS);
    setEmotion('loving');
    setPraiseBadge('✨ 新魔法甜點開始製作！');
    setMessages([
      {
        id: `reset-${Date.now()}`,
        role: 'assistant',
        text: initialEn,
        zh: initialZh,
        timestamp: Date.now(),
      },
    ]);
    speakLine(initialEn);
  };

  return (
    <div className="relative min-h-[calc(100vh-76px)]">
      {/* Dreamy Cafe Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center z-0 opacity-40 pointer-events-none"
        style={{ backgroundImage: 'url(./art/cafe-bg.jpg)' }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#1a1040]/80 via-[#221350]/65 to-[#160f36]/92 z-0 pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 pb-8 pt-3 space-y-4">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopCurrentSpeech();
              onBack();
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-bold active:scale-95 transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            回星光基地
          </button>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-block px-4 py-1.5 rounded-full bg-pink-500/30 border border-pink-300/50 font-bold text-pink-100 text-sm">
              🧁 {charInfo.name}的星光甜點屋
            </span>
            <button
              type="button"
              onClick={handleResetOrder}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-sm font-bold cursor-pointer active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              做新甜點
            </button>
          </div>
        </div>

        {/* Character Stage */}
        <div className="glass-panel rounded-3xl p-4 md:p-5">
          <CharacterStage
            character={character}
            emotion={emotion}
            isSpeaking={isSpeaking}
            praiseBadge={praiseBadge}
            speechEnglish={lastAssistant?.text || initialEn}
            speechZh={lastAssistant?.zh || initialZh}
            showZh={settings.showZhHints}
            onReplayAudio={() => speakLine(lastAssistant?.text || initialEn)}
            equippedEmojis={equippedEmojis}
          />
        </div>

        {/* Middle Row: Magic Dessert Tray + Mini Conversation Log */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Magic Dessert Tray */}
          <div className="lg:col-span-5 glass-panel rounded-3xl p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-extrabold text-yellow-200 text-base flex items-center gap-1.5">
                  <span>🍽️</span> 妳的魔法甜點餐盤
                </h3>
                <span className="text-xs text-pink-200 font-bold bg-pink-500/25 px-2.5 py-0.5 rounded-full">
                  說出英文就會變出甜點！
                </span>
              </div>
              <div className="min-h-[118px] rounded-2xl bg-gradient-to-br from-purple-950/60 to-pink-950/50 border-2 border-pink-300/35 p-3 flex flex-wrap items-center justify-center gap-2.5">
                {trayItems.map((itemKey, idx) => {
                  const visual = CAFE_VISUAL_ITEMS[itemKey] || CAFE_VISUAL_ITEMS.cupcake;
                  return (
                    <div
                      key={`${itemKey}-${idx}`}
                      className={`animate-pop-in flex flex-col items-center px-3 py-2 rounded-2xl border ${visual.color}`}
                    >
                      <span className="text-3xl md:text-4xl drop-shadow">{visual.emoji}</span>
                      <span className="text-[11px] font-bold text-white/95 mt-0.5">
                        {visual.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent user utterances */}
            <div className="mt-3 space-y-1.5 max-h-[110px] overflow-y-auto pr-1">
              {messages
                .filter((m) => m.role === 'user')
                .slice(-3)
                .map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2 text-sm bg-teal-500/20 border border-teal-300/35 rounded-xl px-3 py-1.5"
                  >
                    <Sparkles className="w-4 h-4 text-yellow-300 shrink-0" />
                    <span className="font-bold text-teal-100 truncate">妳剛才說：{m.text}</span>
                  </div>
                ))}
            </div>
          </div>

          {/* Right: Magic Hint Bubbles + Big Star Mic */}
          <div className="lg:col-span-7 glass-panel rounded-3xl p-4 md:p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="font-extrabold text-pink-200 text-base flex items-center gap-1.5">
                  <span>🪄</span> 魔法開口小提示（不會講可以偷看、先聽發音！）
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {hints.map((hint, idx) => (
                  <div
                    key={`${hint.english}-${idx}`}
                    className="rounded-2xl bg-white/12 border-2 border-purple-200/35 p-2.5 flex flex-col justify-between gap-2 hover:bg-white/20 transition"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <span className="text-2xl mr-1">{hint.emoji}</span>
                        <p className="text-base font-extrabold text-white leading-tight mt-0.5">
                          {hint.english}
                        </p>
                        {settings.showZhHints && (
                          <p className="text-xs text-purple-200 font-medium mt-0.5">{hint.zh}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await ensureAudioUnlocked();
                          sfx.playPop();
                          speakLine(hint.english);
                        }}
                        className="shrink-0 w-9 h-9 rounded-xl bg-purple-500/60 hover:bg-purple-500 text-white flex items-center justify-center cursor-pointer active:scale-95"
                        title="聽發音"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={isThinking || isRecording}
                      onClick={async () => {
                        await ensureAudioUnlocked();
                        sfx.playPop();
                        await processTurn({ textInput: hint.english });
                      }}
                      className="w-full py-1.5 rounded-xl bg-gradient-to-r from-pink-500/70 to-purple-500/70 hover:from-pink-500 hover:to-purple-500 text-xs font-bold text-white cursor-pointer active:scale-95 disabled:opacity-50"
                    >
                      唸完點我送出 ✨
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col items-center pt-1">
              <MicButton
                isRecording={isRecording}
                isThinking={isThinking}
                volume={volume}
                onToggle={handleToggleMic}
                labelIdle="按星星麥克風，用英文跟她聊天！（講單字或中英夾雜都可以喔）"
              />
              {micError && (
                <p className="mt-2 text-xs text-amber-200 bg-amber-900/50 border border-amber-400/40 rounded-xl px-3 py-2 text-center">
                  {micError}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
