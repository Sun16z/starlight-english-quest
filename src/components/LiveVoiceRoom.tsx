import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Headphones,
  Volume2,
  Sparkles,
  KeyRound,
  Trophy,
  RotateCcw,
} from 'lucide-react';
import type {
  AppSettings,
  CharacterId,
  HintOption,
  LiveSceneMode,
  LiveVoiceName,
  PraiseRecord,
} from '../types';
import { CAFE_VISUAL_ITEMS, CHARACTERS } from '../data/curriculum';
import {
  GeminiLiveClient,
  NATURAL_VOICE_OPTIONS,
  type LiveGameToolEvent,
} from '../utils/geminiLive';
import { ensureAudioUnlocked, sfx } from '../utils/audio';

interface LiveVoiceRoomProps {
  character: CharacterId;
  initialScene?: LiveSceneMode;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  equippedEmojis: string[];
  onEarnStars: (stars: number, record: PraiseRecord) => void;
  onOpenParentSettings: () => void;
  onGoGarage: () => void;
  onBack: () => void;
}

interface LiveLogEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const DEFAULT_HINTS_BY_SCENE: Record<LiveSceneMode, HintOption[]> = {
  collab: [
    { english: 'Hello! I am happy today!', zh: '哈囉！我今天很開心！', emoji: '😊' },
    { english: 'I like purple and stars!', zh: '我喜歡紫色跟星星！', emoji: '💜' },
    { english: "Let's make a fun story!", zh: '我們一起編好玩的故事！', emoji: '✨' },
  ],
  cafe: [
    { english: 'I want a strawberry cupcake!', zh: '我想要草莓杯子蛋糕！', emoji: '🧁' },
    { english: 'Boba tea, please!', zh: '麻煩珍珠奶茶！', emoji: '🧋' },
    { english: 'Add rainbow sprinkles!', zh: '加彩虹糖珠！', emoji: '🌈' },
  ],
  kart: [
    { english: 'Go! Go! Go!', zh: '衝啊衝啊！', emoji: '🚀' },
    { english: 'Purple star lane!', zh: '走紫色星星跑道！', emoji: '💜' },
    { english: 'Star turbo boost!', zh: '星光渦輪加速！', emoji: '⚡' },
  ],
};

const SCENE_META: Record<
  LiveSceneMode,
  { label: string; emoji: string; desc: string; bg?: string }
> = {
  collab: {
    label: '自由聊天＆編故事',
    emoji: '✨',
    desc: '像和 ChatGPT 溫柔大姊姊打電話一樣，聊生活、聊庫洛米、一起編星光冒險！',
  },
  cafe: {
    label: '甜點屋即時協作',
    emoji: '🧁',
    desc: '邊自然聊天邊一起設計夢幻甜點，講到什麼餐盤上就會立刻變出來！',
    bg: './art/cafe-bg.jpg',
  },
  kart: {
    label: '銀河賽車即時衝刺',
    emoji: '🏎️',
    desc: '免按按鈕！跟姊姊邊聊天喊口號，星光賽車就會即時加速衝過 5 道星門！',
    bg: './art/galaxy-track-bg.jpg',
  },
};

export const LiveVoiceRoom: React.FC<LiveVoiceRoomProps> = ({
  character,
  initialScene = 'collab',
  settings,
  onUpdateSettings,
  equippedEmojis,
  onEarnStars,
  onOpenParentSettings,
  onGoGarage,
  onBack,
}) => {
  const [scene, setScene] = useState<LiveSceneMode>(initialScene);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [userVolume, setUserVolume] = useState(0);
  const [aiVolume, setAiVolume] = useState(0);

  const [liveAiText, setLiveAiText] = useState(
    '點下方「開始星光語音通話」，就像跟溫柔大姊姊打電話一樣直接開口聊英文！'
  );
  const [liveUserText, setLiveUserText] = useState('');
  const [praiseBadge, setPraiseBadge] = useState('');
  const [hints, setHints] = useState<HintOption[]>(DEFAULT_HINTS_BY_SCENE[initialScene]);
  const [log, setLog] = useState<LiveLogEntry[]>([]);

  // Live visual state synced by Gemini 3.8 Live tool calls!
  const [trayItems, setTrayItems] = useState<string[]>(['cupcake']);
  const [kartGatesPassed, setKartGatesPassed] = useState(0);
  const [kartZooming, setKartZooming] = useState(false);

  const clientRef = useRef<GeminiLiveClient | null>(null);
  const lastUserUtteranceRef = useRef('');
  const charInfo = CHARACTERS[character];

  useEffect(() => {
    return () => {
      clientRef.current?.disconnect();
      clientRef.current = null;
    };
  }, []);

  const resolveApiKey = async (): Promise<string> => {
    if (settings.customApiKey.trim()) return settings.customApiKey.trim();
    try {
      const res = await fetch('./api/live-key');
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const json = await res.json();
        if (json?.apiKey) return String(json.apiKey);
      }
    } catch {
      // Static GitHub Pages mode without local backend
    }
    return '';
  };

  const handleGameEvent = (ev: LiveGameToolEvent) => {
    const earned = ev.stars || 4;
    const badge = ev.praiseTitle || '🌟 Wonderful Voice!';
    setPraiseBadge(`${badge} +${earned}⭐`);
    sfx.playSparkle();

    confetti({
      particleCount: 55,
      spread: 72,
      origin: { y: 0.58 },
      colors: ['#f472b6', '#c084fc', '#5eead4', '#fde047'],
    });

    if (ev.cafeItem && ev.cafeItem !== 'none' && CAFE_VISUAL_ITEMS[ev.cafeItem]) {
      setTrayItems((prev) => [...prev.slice(-7), ev.cafeItem!]);
    }

    if (ev.kartBoost || scene === 'kart') {
      sfx.playBoost();
      setKartZooming(true);
      setTimeout(() => setKartZooming(false), 750);
      setKartGatesPassed((prev) => {
        const next = Math.min(5, prev + 1);
        if (next === 5 && prev < 5) {
          sfx.playFanfare();
          confetti({
            particleCount: 130,
            spread: 100,
            origin: { y: 0.5 },
            colors: ['#fde047', '#5eead4', '#f472b6', '#c084fc'],
          });
        }
        return next;
      });
    }

    if (ev.hints && ev.hints.length > 0) {
      setHints(ev.hints.slice(0, 3));
    }

    const spokenText = ev.englishUsed || lastUserUtteranceRef.current || 'Voice conversation';
    onEarnStars(earned, {
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
      mode: 'live',
      character,
      childSaid: lastUserUtteranceRef.current || spokenText,
      englishUsed: spokenText,
      praiseTitle: badge,
      parentTipZh:
        ev.parentTipZh || `寶貝在即時語音通話中自然說出了「${spokenText}」，快誇誇她的勇氣！`,
      stars: earned,
    });
  };

  const startCall = async (overrideScene?: LiveSceneMode, overrideVoice?: LiveVoiceName) => {
    await ensureAudioUnlocked();
    setErrorMsg('');

    const targetScene = overrideScene || scene;
    const effectiveSettings: AppSettings = overrideVoice
      ? { ...settings, voiceName: overrideVoice }
      : settings;

    const apiKey = await resolveApiKey();
    if (!apiKey) {
      setStatus('error');
      setErrorMsg('請先點上方「貼入 Gemini 金鑰」輸入一次金鑰，就能立刻開啟像 ChatGPT 進階語音一樣的真人感即時通話！');
      return;
    }

    clientRef.current?.disconnect();
    sfx.playRecordStart();
    setIsMuted(false);
    setLiveUserText('');
    setLiveAiText('正在接通溫柔星光語音線… ✨');

    const client = new GeminiLiveClient({
      onStatusChange: (next, detail) => {
        if (next === 'connecting') setStatus('connecting');
        else if (next === 'connected') setStatus('connected');
        else if (next === 'error') {
          setStatus('error');
          if (detail) setErrorMsg(detail);
        } else {
          setStatus('idle');
        }
      },
      onUserVolume: setUserVolume,
      onAiVolume: setAiVolume,
      onAiSpeakingChange: setIsAiSpeaking,
      onUserTranscript: (txt) => {
        lastUserUtteranceRef.current = txt;
        setLiveUserText(txt);
      },
      onAiTranscript: (txt, isEnd) => {
        setLiveAiText(txt);
        if (isEnd && txt) {
          setLog((prev) => [
            ...prev.slice(-9),
            ...(lastUserUtteranceRef.current
              ? [
                  {
                    id: `u-${Date.now()}`,
                    role: 'user' as const,
                    text: lastUserUtteranceRef.current,
                  },
                ]
              : []),
            { id: `a-${Date.now() + 1}`, role: 'assistant' as const, text: txt },
          ]);
        }
      },
      onGameEvent: handleGameEvent,
    });

    clientRef.current = client;
    await client.connect({
      apiKey,
      character,
      scene: targetScene,
      settings: effectiveSettings,
    });
  };

  const endCall = () => {
    sfx.playPop();
    clientRef.current?.disconnect();
    clientRef.current = null;
    setStatus('idle');
    setIsAiSpeaking(false);
    setUserVolume(0);
    setAiVolume(0);
  };

  const switchScene = (nextScene: LiveSceneMode) => {
    sfx.playPop();
    setScene(nextScene);
    setHints(DEFAULT_HINTS_BY_SCENE[nextScene]);
    setPraiseBadge('');
    if (nextScene === 'kart') setKartGatesPassed(0);
    if (status === 'connected' || status === 'connecting') {
      startCall(nextScene);
    }
  };

  const handleChangeVoice = (nextVoice: LiveVoiceName) => {
    sfx.playPop();
    onUpdateSettings({ ...settings, voiceName: nextVoice });
    if (status === 'connected') {
      startCall(scene, nextVoice);
    }
  };

  const activeScale =
    status === 'connected'
      ? 1 + (isAiSpeaking ? aiVolume * 0.24 : userVolume * 0.28)
      : 1;

  const sceneMeta = SCENE_META[scene];
  const kartPct = Math.round((kartGatesPassed / 5) * 100);

  return (
    <div className="relative min-h-[calc(100vh-76px)]">
      {sceneMeta.bg && (
        <div
          className="fixed inset-0 bg-cover bg-center z-0 opacity-35 pointer-events-none transition-all duration-700"
          style={{ backgroundImage: `url(${sceneMeta.bg})` }}
        />
      )}
      <div className="fixed inset-0 bg-gradient-to-b from-[#150e38]/82 via-[#1e144a]/72 to-[#130c30]/92 z-0 pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 pb-8 pt-3 space-y-4">
        {/* Top Bar: Back + Scene Tabs + Natural Voice Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              endCall();
              onBack();
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-bold active:scale-95 transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            回星光基地
          </button>

          {/* 3 Live Collaborative Scenes */}
          <div className="flex flex-wrap gap-2">
            {(['collab', 'cafe', 'kart'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => switchScene(s)}
                className={`px-3.5 py-2 rounded-2xl font-bold text-xs md:text-sm border-2 transition cursor-pointer active:scale-95 ${
                  scene === s
                    ? 'bg-gradient-to-r from-pink-500/80 to-purple-500/80 border-yellow-200 text-white shadow-lg'
                    : 'bg-white/10 border-white/20 text-purple-100 hover:bg-white/20'
                }`}
              >
                {SCENE_META[s].emoji} {SCENE_META[s].label}
              </button>
            ))}
          </div>

          {/* Live Voice Tone Selector */}
          <select
            value={settings.voiceName || 'Sulafat'}
            onChange={(e) => handleChangeVoice(e.target.value as LiveVoiceName)}
            className="px-3.5 py-2 rounded-2xl bg-[#2a1d5e] border-2 border-purple-300/40 text-xs md:text-sm font-bold text-yellow-100 cursor-pointer"
            title="切換自然真人音色"
          >
            {NATURAL_VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        {/* Main Split Layout (iPad Pro Landscape Optimized!) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: ChatGPT-Style Glowing Starlight Voice Orb + Live Subtitles */}
          <div className="lg:col-span-7 glass-panel rounded-[2rem] p-5 md:p-6 flex flex-col items-center justify-between gap-4 text-center relative overflow-hidden">
            {/* Live Status Pill */}
            <div className="w-full flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs md:text-sm font-extrabold border ${
                  status === 'connected'
                    ? isAiSpeaking
                      ? 'bg-purple-500/40 border-yellow-200 text-yellow-100'
                      : 'bg-teal-500/35 border-teal-200 text-teal-100'
                    : status === 'connecting'
                    ? 'bg-amber-500/30 border-amber-200 text-amber-100'
                    : 'bg-white/10 border-white/20 text-purple-200'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    status === 'connected'
                      ? isAiSpeaking
                        ? 'bg-yellow-300 animate-ping'
                        : 'bg-teal-300 animate-pulse'
                      : 'bg-purple-300'
                  }`}
                />
                {status === 'connected'
                  ? isAiSpeaking
                    ? '💬 姊姊正在溫柔回覆（點頭像可隨時插話）'
                    : isMuted
                    ? '🔇 麥克風已暫停'
                    : '🎙️ 正在即時聽妳說話… 直接開口就行！'
                  : status === 'connecting'
                  ? '✨ 正在接通 Gemini 3.8 即時語音…'
                  : '📞 即時星光語音協作室（免一直按按鈕！）'}
              </span>

              {praiseBadge && (
                <span className="px-3 py-1 rounded-full bg-gradient-to-r from-yellow-300 to-pink-300 text-purple-950 font-black text-xs md:text-sm shadow animate-pop-in">
                  {praiseBadge}
                </span>
              )}
            </div>

            {/* Centerpiece: Liquid Starlight Voice Orb */}
            <div className="relative py-4 flex items-center justify-center">
              {/* Outer pulsing aurora halo */}
              <div
                className={`absolute w-52 h-52 md:w-60 md:h-60 rounded-full blur-2xl transition-all duration-150 ${
                  status === 'connected'
                    ? isAiSpeaking
                      ? 'bg-gradient-to-tr from-yellow-300/50 via-pink-400/55 to-purple-400/55'
                      : 'bg-gradient-to-tr from-teal-300/50 via-cyan-400/45 to-pink-400/45'
                    : 'bg-purple-500/25'
                }`}
                style={{ transform: `scale(${activeScale})` }}
              />

              {/* Animated ring when live */}
              {status === 'connected' && (
                <span
                  className={`absolute w-44 h-44 md:w-52 md:h-52 rounded-full border-4 transition-transform duration-100 ${
                    isAiSpeaking ? 'border-yellow-200/70' : 'border-teal-200/70'
                  }`}
                  style={{ transform: `scale(${activeScale})` }}
                />
              )}

              {/* Tappable Character Portrait (Tap during AI speech to barge-in!) */}
              <button
                type="button"
                onClick={() => {
                  if (status === 'connected' && isAiSpeaking) {
                    clientRef.current?.interruptAiPlayback();
                    sfx.playPop();
                  } else if (status === 'idle' || status === 'error') {
                    startCall();
                  }
                }}
                className="relative z-10 w-40 h-40 md:w-48 md:h-48 rounded-full p-1.5 bg-gradient-to-tr from-pink-400 via-purple-400 to-teal-300 shadow-2xl cursor-pointer active:scale-95 transition"
                title={status === 'connected' ? '點一下可插話' : '點一下開始星光語音通話'}
              >
                <img
                  src={charInfo.avatar}
                  alt={charInfo.name}
                  className="w-full h-full rounded-full object-cover border-4 border-white/90"
                />
                {equippedEmojis.slice(0, 3).map((em, i) => (
                  <span
                    key={`${em}-${i}`}
                    className="absolute text-3xl drop-shadow-lg"
                    style={{
                      top: i === 0 ? '-8px' : undefined,
                      bottom: i > 0 ? '-6px' : undefined,
                      left: i === 1 ? '-6px' : undefined,
                      right: i !== 1 ? '-6px' : undefined,
                    }}
                  >
                    {em}
                  </span>
                ))}
              </button>
            </div>

            {/* Live Subtitle Card */}
            <div className="w-full glass-card-light text-slate-900 rounded-3xl p-4 shadow-xl border-4 border-purple-200/90 text-left space-y-1.5 min-h-[96px]">
              <p className="text-lg md:text-xl font-bold text-purple-950 leading-snug">
                {liveAiText}
              </p>
              {liveUserText && (
                <p className="text-xs md:text-sm font-bold text-teal-700 bg-teal-50 rounded-xl px-3 py-1 inline-block">
                  👧 剛才聽到妳說：{liveUserText}
                </p>
              )}
            </div>

            {errorMsg && (
              <div className="w-full rounded-2xl bg-amber-900/55 border border-amber-300/50 p-3 text-sm text-amber-100 flex flex-wrap items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={onOpenParentSettings}
                  className="px-3 py-1.5 rounded-xl bg-yellow-300 text-purple-950 font-black text-xs flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" /> 貼入 Gemini 金鑰
                </button>
              </div>
            )}

            {/* Primary Call Control Buttons */}
            <div className="w-full flex flex-wrap items-center justify-center gap-3 pt-1">
              {status !== 'connected' && status !== 'connecting' ? (
                <button
                  type="button"
                  onClick={() => startCall()}
                  className="flex items-center gap-2.5 px-8 py-4 rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 text-slate-950 font-black text-lg md:text-xl shadow-2xl shadow-teal-500/40 hover:scale-105 active:scale-95 transition cursor-pointer"
                >
                  <Phone className="w-6 h-6" />
                  開始星光即時語音通話
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isMuted;
                      setIsMuted(next);
                      clientRef.current?.setMuted(next);
                      sfx.playPop();
                    }}
                    className={`flex items-center gap-2 px-5 py-3 rounded-full font-extrabold text-sm md:text-base border-2 cursor-pointer active:scale-95 transition ${
                      isMuted
                        ? 'bg-amber-400 text-slate-950 border-white'
                        : 'bg-white/15 text-white border-white/30 hover:bg-white/25'
                    }`}
                  >
                    {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    {isMuted ? '已靜音（點我開口）' : '暫停收音'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !settings.headphoneMode;
                      onUpdateSettings({ ...settings, headphoneMode: next });
                      clientRef.current?.setHeadphoneMode(next);
                      sfx.playPop();
                    }}
                    className={`flex items-center gap-2 px-4 py-3 rounded-full font-bold text-xs md:text-sm border cursor-pointer active:scale-95 transition ${
                      settings.headphoneMode
                        ? 'bg-purple-500/50 border-purple-200 text-white'
                        : 'bg-white/10 border-white/25 text-purple-100'
                    }`}
                    title="外放防回音模式可避免 iPad 喇叭聲音干擾；戴耳機時可開啟隨時插話"
                  >
                    {settings.headphoneMode ? (
                      <>
                        <Headphones className="w-4 h-4" /> 耳機模式（隨時插話）
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4" /> 平板外放（防回音最穩）
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={endCall}
                    className="flex items-center gap-2 px-6 py-3 rounded-full bg-rose-500 hover:bg-rose-600 text-white font-black text-sm md:text-base shadow-xl cursor-pointer active:scale-95 transition"
                  >
                    <PhoneOff className="w-5 h-5" />
                    結束通話
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Right: Live Interactive Visual Co-Creation Stage + Magic Hints */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Dynamic Visual Stage depending on Scene */}
            <div className="glass-panel rounded-[2rem] p-4 md:p-5 flex-1 flex flex-col justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-yellow-200 text-base flex items-center gap-2 mb-1">
                  <span>{sceneMeta.emoji}</span>
                  <span>{sceneMeta.label}</span>
                </h3>
                <p className="text-xs text-purple-200">{sceneMeta.desc}</p>
              </div>

              {scene === 'cafe' && (
                <div className="space-y-2">
                  <div className="min-h-[150px] rounded-2xl bg-gradient-to-br from-purple-950/65 to-pink-950/55 border-2 border-pink-300/35 p-3 flex flex-wrap items-center justify-center gap-2.5">
                    {trayItems.map((itemKey, idx) => {
                      const v = CAFE_VISUAL_ITEMS[itemKey] || CAFE_VISUAL_ITEMS.cupcake;
                      return (
                        <div
                          key={`${itemKey}-${idx}`}
                          className={`animate-pop-in flex flex-col items-center px-3 py-2 rounded-2xl border ${v.color}`}
                        >
                          <span className="text-3xl drop-shadow">{v.emoji}</span>
                          <span className="text-[11px] font-bold text-white mt-0.5">{v.label}</span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-center text-pink-200 font-bold">
                    ✨ 聊天提到 strawberry、boba tea、ice cream、chocolate 就會自動變到餐盤上！
                  </p>
                </div>
              )}

              {scene === 'kart' && (
                <div className="space-y-3">
                  <div className="relative pt-14 pb-3 px-2">
                    <div className="h-4 rounded-full bg-white/15 border border-white/25 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-pink-400 via-yellow-300 to-teal-300 transition-all duration-700"
                        style={{ width: `${Math.max(10, kartPct)}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-2 text-lg">
                      {[1, 2, 3, 4, 5].map((g) => (
                        <span key={g} className={kartGatesPassed >= g ? 'scale-110' : 'opacity-45'}>
                          {kartGatesPassed >= g ? '⭐' : g === 5 ? '🏆' : '🌟'}
                        </span>
                      ))}
                    </div>
                    <div
                      className="absolute top-0 transition-all duration-700 ease-out"
                      style={{ left: `calc(${Math.min(78, Math.max(2, kartPct * 0.76))}%)` }}
                    >
                      <img
                        src="./art/starlight-kart.jpg"
                        alt="Kart"
                        className={`w-16 h-16 rounded-2xl object-cover border-2 border-yellow-200 shadow-xl ${
                          kartZooming ? 'animate-kart-zoom' : 'animate-float'
                        }`}
                      />
                    </div>
                  </div>
                  {kartGatesPassed >= 5 ? (
                    <div className="rounded-2xl bg-yellow-400/20 border border-yellow-300/60 p-3 text-center space-y-2">
                      <p className="font-black text-yellow-200 text-sm">🏆 衝過終點拿冠軍啦！</p>
                      <div className="flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            endCall();
                            onGoGarage();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-yellow-300 text-purple-950 font-black text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Trophy className="w-3.5 h-3.5" /> 去改裝屋買禮物
                        </button>
                        <button
                          type="button"
                          onClick={() => setKartGatesPassed(0)}
                          className="px-3 py-1.5 rounded-xl bg-white/15 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> 再跑一圈
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-center text-teal-200 font-bold">
                      目前進度：{kartGatesPassed} / 5 星門 — 直接開口說英文就能加速衝刺！
                    </p>
                  )}
                </div>
              )}

              {scene === 'collab' && (
                <div className="space-y-2 max-h-[195px] overflow-y-auto pr-1">
                  {log.length === 0 ? (
                    <div className="rounded-2xl bg-white/8 border border-white/15 p-4 text-center text-xs md:text-sm text-purple-200 space-y-1">
                      <p className="text-2xl">🌸💫</p>
                      <p className="font-bold text-white">像跟好姊妹打電話一樣輕鬆聊！</p>
                      <p>可以聊今天學校發生的事、庫洛米、最愛的食物，或請姊姊跟妳一起編一個星光冒險故事～</p>
                    </div>
                  ) : (
                    log.map((entry) => (
                      <div
                        key={entry.id}
                        className={`rounded-2xl px-3 py-2 text-xs md:text-sm font-medium ${
                          entry.role === 'user'
                            ? 'bg-teal-500/25 border border-teal-300/40 text-teal-100 ml-5'
                            : 'bg-purple-500/25 border border-purple-300/35 text-purple-100 mr-5'
                        }`}
                      >
                        <span className="font-black mr-1">
                          {entry.role === 'user' ? '👧 妳：' : `✨ ${charInfo.name}：`}
                        </span>
                        {entry.text}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Live Adaptive Magic Hint Bubbles */}
            <div className="glass-panel rounded-[2rem] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-pink-200 text-sm flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> 不知道講什麼？照著唸這 3 句就行！
                </h4>
              </div>
              <div className="space-y-2">
                {hints.map((h, i) => (
                  <button
                    key={`${h.english}-${i}`}
                    type="button"
                    onClick={() => {
                      sfx.playPop();
                      if (status === 'connected') {
                        lastUserUtteranceRef.current = h.english;
                        setLiveUserText(h.english);
                        clientRef.current?.sendTextMessage(h.english);
                      } else {
                        startCall();
                      }
                    }}
                    className="w-full text-left rounded-2xl bg-white/10 hover:bg-white/20 border border-purple-200/35 px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer active:scale-[0.98] transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">{h.emoji}</span>
                      <div>
                        <p className="text-sm md:text-base font-extrabold text-white leading-tight">
                          {h.english}
                        </p>
                        {settings.showZhHints && (
                          <p className="text-xs text-purple-200 font-medium">{h.zh}</p>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-teal-200 shrink-0">
                      {status === 'connected' ? '點我送出 ✨' : '開通話 →'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
