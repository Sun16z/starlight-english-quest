import React, { useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, Volume2, Trophy, RotateCcw, Sparkles } from 'lucide-react';
import type {
  AppSettings,
  CharacterEmotion,
  CharacterId,
  PraiseRecord,
} from '../types';
import { KART_TRACKS } from '../data/curriculum';
import { ensureAudioUnlocked, sfx, stopCurrentSpeech, WavVoiceRecorder } from '../utils/audio';
import { sendVoiceOrTextTurn, speakCharacterLine } from '../utils/aiClient';
import { CharacterStage } from './CharacterStage';
import { MicButton } from './MicButton';

interface KartModeProps {
  character: CharacterId;
  settings: AppSettings;
  equippedEmojis: string[];
  onEarnStars: (stars: number, record: PraiseRecord) => void;
  onGoGarage: () => void;
  onBack: () => void;
}

export const KartMode: React.FC<KartModeProps> = ({
  character,
  settings,
  equippedEmojis,
  onEarnStars,
  onGoGarage,
  onBack,
}) => {
  const [trackId, setTrackId] = useState(KART_TRACKS[0].id);
  const track = KART_TRACKS.find((t) => t.id === trackId) || KART_TRACKS[0];

  const [gateIndex, setGateIndex] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [kartZooming, setKartZooming] = useState(false);
  const [emotion, setEmotion] = useState<CharacterEmotion>('excited');
  const [praiseBadge, setPraiseBadge] = useState<string>('🏎️ 語音星光加速賽準備出發！');
  const [speechEn, setSpeechEn] = useState(track.gates[0].promptEnglish);
  const [speechZh, setSpeechZh] = useState(track.gates[0].promptZh);
  const [isRecording, setIsRecording] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  const [micError, setMicError] = useState('');

  const recorderRef = useRef(new WavVoiceRecorder());
  const currentGate = track.gates[gateIndex] || track.gates[0];
  const progressPct = isFinished ? 100 : Math.round((gateIndex / track.gates.length) * 100);

  const speakLine = async (text: string) => {
    setIsSpeaking(true);
    try {
      await speakCharacterLine(text, character, settings);
    } finally {
      setIsSpeaking(false);
    }
  };

  const startTrack = async (newTrackId: string) => {
    await ensureAudioUnlocked();
    stopCurrentSpeech();
    sfx.playPop();
    const t = KART_TRACKS.find((x) => x.id === newTrackId) || KART_TRACKS[0];
    setTrackId(t.id);
    setGateIndex(0);
    setIsFinished(false);
    setEmotion('excited');
    setPraiseBadge(`🏎️ ${t.name} 準備起跑！`);
    setSpeechEn(t.gates[0].promptEnglish);
    setSpeechZh(t.gates[0].promptZh);
    speakLine(t.gates[0].promptEnglish);
  };

  const triggerGateBoost = async (payload: { audioBase64?: string; textInput?: string }) => {
    setIsThinking(true);
    try {
      const result = await sendVoiceOrTextTurn({
        audioBase64: payload.audioBase64,
        textInput: payload.textInput,
        character,
        mode: 'kart',
        sceneContext: `Galaxy Starlight Kart Race! Track: ${track.englishName}, Gate ${gateIndex + 1}/5 (${currentGate.title}). Challenge was: "${currentGate.promptEnglish}". Celebrate her spoken boost loudly and excitedly (1 short sentence)! Set kart_boost=true!`,
        history: [],
        settings,
      });

      sfx.playBoost();
      setKartZooming(true);
      setTimeout(() => setKartZooming(false), 750);

      const nextIdx = gateIndex + 1;
      const finishedNow = nextIdx >= track.gates.length;

      const earned = finishedNow ? result.stars_earned + 10 : result.stars_earned;
      onEarnStars(earned, {
        id: `${Date.now()}-${Math.random()}`,
        timestamp: Date.now(),
        mode: 'kart',
        character,
        childSaid: result.heard_text || payload.textInput || 'Go! Go! Go!',
        englishUsed: result.english_used || payload.textInput || 'Go!',
        praiseTitle: finishedNow ? '🏆 Galaxy Champion!' : result.praise_title,
        parentTipZh: result.praise_zh_for_parent,
        stars: earned,
      });

      if (finishedNow) {
        setIsFinished(true);
        setEmotion('cheering');
        setPraiseBadge(`🏆 第一名大冠軍！！ +${earned}⭐`);
        setSpeechEn(currentGate.successPraise);
        setSpeechZh(currentGate.successZh);
        sfx.playFanfare();
        confetti({
          particleCount: 130,
          spread: 100,
          origin: { y: 0.55 },
          colors: ['#fde047', '#5eead4', '#f472b6', '#c084fc'],
        });
        await speakLine(currentGate.successPraise);
      } else {
        confetti({
          particleCount: 60,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#5eead4', '#fde047', '#f472b6'],
        });
        const nextGate = track.gates[nextIdx];
        setGateIndex(nextIdx);
        setEmotion('excited');
        setPraiseBadge(`${result.praise_title} 渦輪加速！+${earned}⭐`);
        const combinedEn = `${result.reply_english} ${nextGate.promptEnglish}`;
        setSpeechEn(combinedEn);
        setSpeechZh(`${result.reply_zh} 下一關：${nextGate.promptZh}`);
        await speakLine(combinedEn);
      }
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
        setMicError('麥克風尚未啟用！請允許 Safari 麥克風權限，或直接點選下方加速咒語卡片！');
      }
      return;
    }

    setIsRecording(false);
    setVolume(0);
    const { base64Wav, durationSec } = recorderRef.current.stop();
    if (durationSec < 0.25) return;

    await triggerGateBoost({
      audioBase64: settings.demoMode ? undefined : base64Wav,
      textInput: settings.demoMode ? currentGate.hints[0]?.english : undefined,
    });
  };

  return (
    <div className="relative min-h-[calc(100vh-76px)]">
      {/* Rainbow Galaxy Track Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center z-0 opacity-45 pointer-events-none"
        style={{ backgroundImage: 'url(./art/galaxy-track-bg.jpg)' }}
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#14103c]/78 via-[#1f1652]/65 to-[#160f36]/90 z-0 pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 pb-8 pt-3 space-y-4">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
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

          <div className="flex flex-wrap gap-2">
            {KART_TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => startTrack(t.id)}
                className={`px-4 py-2 rounded-2xl font-bold text-sm md:text-base border-2 transition cursor-pointer active:scale-95 ${
                  t.id === trackId
                    ? `bg-gradient-to-r ${t.badgeColor} border-yellow-200 shadow-lg`
                    : 'bg-white/10 border-white/20 hover:bg-white/20'
                }`}
              >
                {t.emoji} {t.name}
              </button>
            ))}
          </div>
        </div>

        {/* Live Animated Rainbow Track & Starlight Kart */}
        <div className="glass-panel rounded-3xl p-4 md:p-5 overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="font-extrabold text-teal-200 text-base md:text-lg">
              {track.emoji} {track.name} · {track.englishName}
            </span>
            <span className="px-3 py-1 rounded-full bg-yellow-300/20 border border-yellow-300/50 text-yellow-200 font-extrabold text-sm">
              {isFinished ? '🏆 衝過終點！' : `第 ${gateIndex + 1} / ${track.gates.length} 星門`}
            </span>
          </div>

          {/* Track Lane */}
          <div className="relative pt-14 pb-4 px-4">
            {/* Rainbow Road Bar */}
            <div className="h-5 rounded-full bg-white/15 border border-white/25 overflow-hidden shadow-inner">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-400 via-yellow-300 via-teal-300 to-purple-400 transition-all duration-700"
                style={{ width: `${Math.max(10, progressPct)}%` }}
              />
            </div>

            {/* 5 Star Gate Markers */}
            <div className="flex justify-between mt-2 px-1">
              {track.gates.map((g, idx) => {
                const passed = isFinished || idx < gateIndex;
                const active = !isFinished && idx === gateIndex;
                return (
                  <div key={g.id} className="flex flex-col items-center text-center">
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-lg border-2 transition ${
                        passed
                          ? 'bg-yellow-300 text-purple-950 border-white scale-105'
                          : active
                          ? 'bg-pink-500 text-white border-yellow-200 animate-bounce shadow-lg'
                          : 'bg-white/10 text-white/60 border-white/20'
                      }`}
                    >
                      {passed ? '⭐' : g.emoji}
                    </span>
                    <span className="text-[11px] font-bold text-white/85 mt-1 hidden sm:block">
                      {g.title}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Moving Starlight Kart Avatar */}
            <div
              className="absolute top-0 transition-all duration-700 ease-out"
              style={{
                left: `calc(${Math.min(86, Math.max(2, progressPct * 0.84))}%)`,
              }}
            >
              <div className={`relative ${kartZooming ? 'animate-kart-zoom' : 'animate-float'}`}>
                <img
                  src="./art/starlight-kart.jpg"
                  alt="Starlight Kart"
                  className="w-16 h-16 md:w-20 md:h-20 rounded-2xl object-cover border-3 border-yellow-200 shadow-2xl"
                />
                {equippedEmojis[0] && (
                  <span className="absolute -top-2 -right-2 text-2xl drop-shadow">
                    {equippedEmojis[0]}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Character Speech Stage */}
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

        {/* Finish Celebration OR Active Gate Controls */}
        {isFinished ? (
          <div className="glass-panel rounded-3xl p-6 text-center space-y-4 animate-pop-in">
            <div className="text-6xl">🏆✨👑</div>
            <h2 className="text-3xl font-black text-yellow-200">
              太棒了！妳拿到銀河賽車第一名！！
            </h2>
            <p className="text-purple-100 text-lg font-bold">
              剛剛妳勇敢開口說了 5 次英文咒語，幫星光賽車衝過所有星門！
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onGoGarage}
                className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-yellow-400 via-pink-400 to-purple-500 text-purple-950 font-black text-lg shadow-xl hover:scale-105 active:scale-95 transition cursor-pointer"
              >
                <Trophy className="w-5 h-5" />
                去星光改裝屋買禮物 🎀
              </button>
              <button
                type="button"
                onClick={() => startTrack(trackId)}
                className="flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 border-2 border-white/30 font-extrabold text-lg active:scale-95 transition cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                再飆一場！
              </button>
            </div>
          </div>
        ) : (
          <div className="glass-panel rounded-3xl p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-yellow-200 text-base md:text-lg flex items-center gap-2">
                <span>⚡</span> 開口唸出任一句「星光加速咒語」就能衝過去！
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {currentGate.hints.map((hint, idx) => (
                <div
                  key={`${hint.english}-${idx}`}
                  className="rounded-2xl bg-white/12 border-2 border-teal-200/40 p-3 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-2xl">{hint.emoji}</span>
                      <p className="text-lg font-black text-white mt-0.5">{hint.english}</p>
                      {settings.showZhHints && (
                        <p className="text-xs text-teal-200 font-medium">{hint.zh}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await ensureAudioUnlocked();
                        sfx.playPop();
                        speakLine(hint.english);
                      }}
                      className="w-10 h-10 rounded-xl bg-teal-500/60 hover:bg-teal-500 text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-95"
                      title="聽發音"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isThinking || isRecording}
                    onClick={async () => {
                      await ensureAudioUnlocked();
                      await triggerGateBoost({ textInput: hint.english });
                    }}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-teal-400 to-indigo-500 text-white font-extrabold text-xs md:text-sm cursor-pointer active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1"
                  >
                    <Sparkles className="w-4 h-4" /> 唸完啟動加速！
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center pt-1">
              <MicButton
                isRecording={isRecording}
                isThinking={isThinking}
                volume={volume}
                onToggle={handleToggleMic}
                labelIdle="按一下麥克風，大聲唸出加速咒語 🚀"
              />
              {micError && (
                <p className="mt-2 text-xs text-amber-200 bg-amber-900/50 border border-amber-400/40 rounded-xl px-3 py-2 text-center">
                  {micError}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
