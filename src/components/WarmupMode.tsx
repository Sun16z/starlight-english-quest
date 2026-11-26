import React, { useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2, CheckCircle2, Sparkles, ArrowLeft } from 'lucide-react';
import type {
  AppSettings,
  CharacterEmotion,
  CharacterId,
  PraiseRecord,
  VocabCard,
} from '../types';
import { CHARACTERS, VOCAB_PACKS } from '../data/curriculum';
import { ensureAudioUnlocked, sfx, stopCurrentSpeech, WavVoiceRecorder } from '../utils/audio';
import { sendVoiceOrTextTurn, speakCharacterLine } from '../utils/aiClient';
import { MicButton } from './MicButton';
import { CharacterStage } from './CharacterStage';

interface WarmupModeProps {
  character: CharacterId;
  settings: AppSettings;
  masteredWords: string[];
  equippedEmojis: string[];
  onMasterWord: (wordId: string, stars: number, record: PraiseRecord) => void;
  onBack: () => void;
}

export const WarmupMode: React.FC<WarmupModeProps> = ({
  character,
  settings,
  masteredWords,
  equippedEmojis,
  onMasterWord,
  onBack,
}) => {
  const [packId, setPackId] = useState(VOCAB_PACKS[0].id);
  const [selectedCard, setSelectedCard] = useState<VocabCard>(VOCAB_PACKS[0].cards[0]);
  const [isRecording, setIsRecording] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [emotion, setEmotion] = useState<CharacterEmotion>('loving');
  const [praiseBadge, setPraiseBadge] = useState<string>('');
  const [speechEn, setSpeechEn] = useState<string>(
    `Tap a cute card to listen, then say "${VOCAB_PACKS[0].cards[0].word}" with me!`
  );
  const [speechZh, setSpeechZh] = useState<string>(
    `點一下可愛單字卡聽發音，再跟${CHARACTERS[character].name}一起唸「${VOCAB_PACKS[0].cards[0].word}」喔！`
  );
  const [micError, setMicError] = useState<string>('');

  const recorderRef = useRef(new WavVoiceRecorder());
  const currentPack = VOCAB_PACKS.find((p) => p.id === packId) || VOCAB_PACKS[0];

  const speakLine = async (text: string) => {
    setIsSpeaking(true);
    try {
      await speakCharacterLine(text, character, settings);
    } finally {
      setIsSpeaking(false);
    }
  };

  const handleSelectCard = async (card: VocabCard) => {
    await ensureAudioUnlocked();
    sfx.playPop();
    setSelectedCard(card);
    setPraiseBadge('');
    setEmotion('loving');
    setSpeechEn(`Listen! "${card.word}" ... "${card.phrase}"`);
    setSpeechZh(`聽聽看！「${card.word}」（${card.zh}）— 可以試著唸單字或整句喔！`);
    speakLine(`${card.word}. ${card.phrase}`);
  };

  const celebrateCardSuccess = async (
    heard: string,
    replyEn: string,
    replyZh: string,
    badge: string,
    parentTip: string,
    stars: number
  ) => {
    sfx.playSparkle();
    confetti({
      particleCount: 55,
      spread: 65,
      origin: { y: 0.65 },
      colors: ['#f472b6', '#c084fc', '#5eead4', '#fde047'],
    });
    setEmotion('cheering');
    setPraiseBadge(`${badge} +${stars}⭐`);
    setSpeechEn(replyEn);
    setSpeechZh(replyZh);

    onMasterWord(selectedCard.id, stars, {
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
      mode: 'warmup',
      character,
      childSaid: heard,
      englishUsed: selectedCard.word,
      praiseTitle: badge,
      parentTipZh: parentTip,
      stars,
    });

    await speakLine(replyEn);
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
        setMicError('麥克風尚未開啟！請確認使用 HTTPS 網址並允許 Safari 使用麥克風，或先按下方「我大聲唸出來了」按鈕練習喔！');
      }
      return;
    }

    setIsRecording(false);
    setVolume(0);
    const { base64Wav, durationSec } = recorderRef.current.stop();
    if (durationSec < 0.25) {
      setSpeechEn(`Oops, that was super fast! Tap the star mic and say "${selectedCard.word}"!`);
      setSpeechZh(`哎呀剛剛太快按停囉～再點一下星星麥克風，大聲說「${selectedCard.word}」吧！`);
      return;
    }

    setIsThinking(true);
    try {
      const result = await sendVoiceOrTextTurn({
        audioBase64: settings.demoMode ? undefined : base64Wav,
        textInput: settings.demoMode ? selectedCard.phrase : undefined,
        character,
        mode: 'warmup',
        sceneContext: `Vocabulary warm-up practice! Target word: "${selectedCard.word}" (${selectedCard.zh}), target phrase: "${selectedCard.phrase}". Even if her pronunciation is cute and beginner-level or she only said the single word, praise her enthusiastically and specifically! Keep reply under 14 words.`,
        history: [],
        settings,
      });

      await celebrateCardSuccess(
        result.heard_text || selectedCard.word,
        result.reply_english,
        result.reply_zh,
        result.praise_title,
        result.praise_zh_for_parent,
        result.stars_earned
      );
    } finally {
      setIsThinking(false);
    }
  };

  const handleParentAssistedPraise = async () => {
    await ensureAudioUnlocked();
    await celebrateCardSuccess(
      selectedCard.phrase,
      `Yay!! You said "${selectedCard.word}" so clearly! You are a superstar!`,
      `耶！！妳唸「${selectedCard.word}」好清楚喔！妳是超級小巨星！`,
      '🌟 Super Clear Voice!',
      `寶貝跟著唸出了「${selectedCard.word}」（${selectedCard.zh}），給她一個擊掌誇獎！`,
      3
    );
  };

  return (
    <div className="relative z-10 max-w-6xl mx-auto px-4 pb-8 pt-3 space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            stopCurrentSpeech();
            onBack();
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-bold text-base active:scale-95 transition cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          回星光基地
        </button>

        <div className="flex flex-wrap gap-2">
          {VOCAB_PACKS.map((pack) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => {
                sfx.playPop();
                setPackId(pack.id);
                handleSelectCard(pack.cards[0]);
              }}
              className={`px-4 py-2 rounded-2xl font-bold text-sm md:text-base transition border-2 cursor-pointer active:scale-95 ${
                pack.id === packId
                  ? `bg-gradient-to-r ${pack.gradient} border-yellow-200 shadow-lg scale-105`
                  : 'bg-white/10 border-white/20 hover:bg-white/20'
              }`}
            >
              {pack.emoji} {pack.title}
            </button>
          ))}
        </div>
      </div>

      {/* Character Encouragement Header */}
      <div className="glass-panel rounded-3xl p-4 md:p-5">
        <CharacterStage
          character={character}
          emotion={emotion}
          isSpeaking={isSpeaking}
          praiseBadge={praiseBadge}
          speechEnglish={speechEn}
          speechZh={speechZh}
          showZh={settings.showZhHints}
          onReplayAudio={() => speakLine(speechEn)}
          equippedEmojis={equippedEmojis}
        />
      </div>

      {/* Main Split: Card Grid + Spotlight Practice */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: 8 Illustrated Cards */}
        <div className="lg:col-span-7 glass-panel rounded-3xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-extrabold text-yellow-200 flex items-center gap-2">
              <span>{currentPack.emoji}</span>
              <span>{currentPack.title}</span>
              <span className="text-xs font-normal text-purple-200 bg-white/10 px-2.5 py-0.5 rounded-full">
                點卡片聽發音
              </span>
            </h2>
            <span className="text-sm font-bold text-teal-200">
              已收集 {currentPack.cards.filter((c) => masteredWords.includes(c.id)).length} / {currentPack.cards.length} ⭐
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {currentPack.cards.map((card) => {
              const isSelected = card.id === selectedCard.id;
              const isDone = masteredWords.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelectCard(card)}
                  className={`relative rounded-2xl p-3 text-center transition-all cursor-pointer active:scale-95 border-2 flex flex-col items-center justify-center min-h-[118px] ${
                    isSelected
                      ? `bg-gradient-to-br ${card.colorClass} border-yellow-200 shadow-xl scale-[1.03]`
                      : 'bg-white/10 border-white/20 hover:bg-white/20'
                  }`}
                >
                  {isDone && (
                    <CheckCircle2 className="w-5 h-5 text-yellow-300 fill-purple-900 absolute top-2 right-2 drop-shadow" />
                  )}
                  <span className="text-4xl mb-1 drop-shadow">{card.emoji}</span>
                  <span className="text-lg font-extrabold tracking-wide text-white leading-tight">
                    {card.word}
                  </span>
                  {settings.showZhHints && (
                    <span className="text-xs text-white/90 mt-0.5 font-medium">{card.zh}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Spotlight Practice + Mic */}
        <div className="lg:col-span-5 glass-panel rounded-3xl p-5 flex flex-col items-center justify-between gap-4 text-center">
          <div className="w-full">
            <div
              className={`mx-auto w-24 h-24 rounded-3xl bg-gradient-to-br ${selectedCard.colorClass} flex items-center justify-center text-6xl shadow-xl border-4 border-white/70 mb-3`}
            >
              {selectedCard.emoji}
            </div>
            <h3 className="text-3xl font-black text-white tracking-wide">{selectedCard.word}</h3>
            {settings.showZhHints && (
              <p className="text-purple-200 font-bold text-base mt-0.5">{selectedCard.zh}</p>
            )}
            <div className="mt-2 px-4 py-2 rounded-2xl bg-white/10 border border-white/20 inline-block">
              <p className="text-lg font-bold text-yellow-200">“{selectedCard.phrase}”</p>
            </div>

            <div className="flex justify-center gap-2.5 mt-3">
              <button
                type="button"
                onClick={async () => {
                  await ensureAudioUnlocked();
                  sfx.playPop();
                  speakLine(selectedCard.word);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-purple-500/50 hover:bg-purple-500/70 border border-purple-200/50 font-bold text-sm cursor-pointer active:scale-95"
              >
                <Volume2 className="w-4 h-4" /> 聽單字
              </button>
              <button
                type="button"
                onClick={async () => {
                  await ensureAudioUnlocked();
                  sfx.playPop();
                  speakLine(selectedCard.phrase);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-pink-500/50 hover:bg-pink-500/70 border border-pink-200/50 font-bold text-sm cursor-pointer active:scale-95"
              >
                <Volume2 className="w-4 h-4" /> 聽短句
              </button>
            </div>
          </div>

          <MicButton
            isRecording={isRecording}
            isThinking={isThinking}
            volume={volume}
            onToggle={handleToggleMic}
            labelIdle={`點麥克風唸「${selectedCard.word}」！`}
            size="md"
          />

          {micError && (
            <p className="text-xs text-amber-200 bg-amber-900/50 border border-amber-400/40 rounded-xl px-3 py-2">
              {micError}
            </p>
          )}

          <button
            type="button"
            onClick={handleParentAssistedPraise}
            className="text-xs md:text-sm font-bold text-teal-200 hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-500/20 border border-teal-300/40 cursor-pointer active:scale-95"
          >
            <Sparkles className="w-4 h-4" />
            我已經大聲唸出來了！（給星星誇誇）
          </button>
        </div>
      </div>
    </div>
  );
};
