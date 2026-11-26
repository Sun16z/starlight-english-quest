import React, { useEffect, useState } from 'react';
import { ShieldCheck, Sparkles, Volume2, Coffee, Play, MessageCircleHeart } from 'lucide-react';
import type {
  AppSettings,
  CharacterId,
  GameMode,
  GarageItem,
  LiveSceneMode,
  PraiseRecord,
} from './types';
import { CHARACTERS, GARAGE_ITEMS, WED_FRI_SESSION_STAGES } from './data/curriculum';
import { CHATGPT_LESSONS } from './data/chatgptCurriculum';
import { ensureAudioUnlocked, sfx, stopCurrentSpeech } from './utils/audio';
import { fetchServerHealth, speakCharacterLine, type ServerHealth } from './utils/aiClient';
import { Starfield } from './components/Starfield';
import { ChatGptLessonBoard } from './components/ChatGptLessonBoard';
import { LiveVoiceRoom } from './components/LiveVoiceRoom';
import { WarmupMode } from './components/WarmupMode';
import { CafeMode } from './components/CafeMode';
import { KartMode } from './components/KartMode';
import { GarageMode } from './components/GarageMode';
import { ParentModal } from './components/ParentModal';

const STORAGE_KEYS = {
  stars: 'seq_stars_v1',
  owned: 'seq_owned_v1',
  equipped: 'seq_equipped_v1',
  mastered: 'seq_mastered_v1',
  records: 'seq_records_v1',
  settings: 'seq_settings_v1',
  stages: 'seq_stages_v1',
  lessons: 'seq_chatgpt_lessons_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [mode, setMode] = useState<GameMode>('home');
  const [liveScene, setLiveScene] = useState<LiveSceneMode>('collab');
  const [character, setCharacter] = useState<CharacterId>('kuro');
  const [stars, setStars] = useState<number>(() => loadJson(STORAGE_KEYS.stars, 15));
  const [ownedIds, setOwnedIds] = useState<string[]>(() => loadJson(STORAGE_KEYS.owned, []));
  const [equippedIds, setEquippedIds] = useState<string[]>(() => loadJson(STORAGE_KEYS.equipped, []));
  const [masteredWords, setMasteredWords] = useState<string[]>(() => loadJson(STORAGE_KEYS.mastered, []));
  const [records, setRecords] = useState<PraiseRecord[]>(() => loadJson(STORAGE_KEYS.records, []));
  const [completedStageIds, setCompletedStageIds] = useState<string[]>(() =>
    loadJson(STORAGE_KEYS.stages, [])
  );
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>(() =>
    loadJson(STORAGE_KEYS.lessons, [])
  );
  const [breakDrawingPrompt, setBreakDrawingPrompt] = useState<string>(
    '拿紙和彩色筆畫一個妳最想送給庫洛咪咪或星光公主的「魔法甜點」或「酷萌賽車」，等一下回來用 2 個英文單字介紹它！'
  );
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = loadJson<Partial<AppSettings>>(STORAGE_KEYS.settings, {});
    return {
      childName: saved.childName || 'Little Star',
      level: saved.level || 1,
      showZhHints: saved.showZhHints ?? true,
      voiceSpeed: saved.voiceSpeed || 'slow',
      voiceName: saved.voiceName || 'Sulafat',
      headphoneMode: saved.headphoneMode ?? false,
      useGeminiVoice: saved.useGeminiVoice ?? true,
      demoMode: saved.demoMode ?? false,
      customApiKey: saved.customApiKey || '',
    };
  });

  const [parentOpen, setParentOpen] = useState(false);
  const [breakMode, setBreakMode] = useState(false);
  const [breakSecondsLeft, setBreakSecondsLeft] = useState(15 * 60);
  const [serverHealth, setServerHealth] = useState<ServerHealth | null>(null);
  const [healthChecked, setHealthChecked] = useState(false);

  useEffect(() => {
    fetchServerHealth().then((h) => {
      setServerHealth(h);
      setHealthChecked(true);
    });
  }, []);

  useEffect(() => localStorage.setItem(STORAGE_KEYS.stars, JSON.stringify(stars)), [stars]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.owned, JSON.stringify(ownedIds)), [ownedIds]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.equipped, JSON.stringify(equippedIds)), [equippedIds]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.mastered, JSON.stringify(masteredWords)), [masteredWords]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(records.slice(-100))), [records]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings)), [settings]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.stages, JSON.stringify(completedStageIds)), [completedStageIds]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.lessons, JSON.stringify(completedLessonIds)), [completedLessonIds]);

  // Countdown timer for the 15-minute screen-off eye-rest drawing break
  useEffect(() => {
    if (!breakMode) return;
    const id = window.setInterval(() => {
      setBreakSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [breakMode]);

  const equippedEmojis = GARAGE_ITEMS.filter((it) => equippedIds.includes(it.id)).map(
    (it) => it.emoji
  );

  const handleEarnStars = (earned: number, record: PraiseRecord) => {
    setStars((s) => s + earned);
    setRecords((prev) => [...prev, record]);
  };

  const handleMasterWord = (wordId: string, earned: number, record: PraiseRecord) => {
    setMasteredWords((prev) => (prev.includes(wordId) ? prev : [...prev, wordId]));
    handleEarnStars(earned, record);
  };

  const handleBuyItem = (item: GarageItem) => {
    if (stars < item.cost || ownedIds.includes(item.id)) return;
    setStars((s) => s - item.cost);
    setOwnedIds((prev) => [...prev, item.id]);
    setEquippedIds((prev) => [...prev, item.id]);
  };

  const handleToggleEquip = (itemId: string) => {
    setEquippedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleSelectCharacter = async (charId: CharacterId) => {
    await ensureAudioUnlocked();
    sfx.playPop();
    setCharacter(charId);
    speakCharacterLine(CHARACTERS[charId].greetingEn, charId, settings);
  };

  const handleEnterMode = async (nextMode: GameMode) => {
    await ensureAudioUnlocked();
    stopCurrentSpeech();
    sfx.playSparkle();
    setMode(nextMode);
  };

  const breakMin = String(Math.floor(breakSecondsLeft / 60)).padStart(2, '0');
  const breakSec = String(breakSecondsLeft % 60).padStart(2, '0');

  return (
    <div className="min-h-screen relative text-white selection:bg-pink-400">
      <Starfield />

      {/* Global Top Navigation Bar */}
      <header className="relative z-20 px-4 py-3 border-b border-white/15 bg-[#19103d]/75 backdrop-blur-md sticky top-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopCurrentSpeech();
              setMode('home');
            }}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <img
              src={CHARACTERS[character].avatar}
              alt="Logo"
              className="w-10 h-10 rounded-full border-2 border-pink-300 object-cover shadow-md group-hover:scale-105 transition"
            />
            <div className="text-left">
              <h1 className="text-base md:text-lg font-black tracking-wide leading-tight bg-gradient-to-r from-pink-200 via-yellow-200 to-teal-200 bg-clip-text text-transparent">
                星光庫洛英文大冒險
              </h1>
              <p className="text-[11px] text-purple-200 font-bold hidden sm:block">
                Starlight English Quest · 勇敢開口就有魔法 ✨
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 md:gap-3">
            {/* Star Coin Counter */}
            <button
              type="button"
              onClick={() => handleEnterMode('garage')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-yellow-400/25 to-pink-500/25 border-2 border-yellow-300/60 font-black text-yellow-200 text-sm md:text-base shadow cursor-pointer active:scale-95"
              title="去星光改裝屋花星星幣"
            >
              <span>⭐</span>
              <span>{stars}</span>
            </button>

            {/* Quick Break Button */}
            <button
              type="button"
              onClick={() => {
                stopCurrentSpeech();
                setBreakSecondsLeft(15 * 60);
                setBreakMode(true);
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-500/20 hover:bg-teal-500/35 border border-teal-300/40 text-teal-100 font-bold text-xs md:text-sm cursor-pointer active:scale-95"
              title="護眼休息 15 分鐘"
            >
              <Coffee className="w-4 h-4" />
              護眼休息
            </button>

            {/* Parent Corner Button */}
            <button
              type="button"
              onClick={() => setParentOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/12 hover:bg-white/25 border border-white/25 text-purple-100 font-bold text-xs md:text-sm cursor-pointer active:scale-95"
            >
              <ShieldCheck className="w-4 h-4 text-pink-300" />
              家長戰報
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10">
        {mode === 'home' && (
          <div className="max-w-6xl mx-auto px-4 py-5 md:py-7 space-y-6">
            {/* #1 Hero Card: 100% Free ChatGPT Bilingual Collaboration Course (Zero API Cost!) */}
            <section className="rounded-[2rem] p-5 md:p-7 bg-gradient-to-r from-emerald-500/35 via-teal-500/35 to-purple-600/45 border-3 border-teal-200/80 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-5">
              <div className="space-y-2 text-center md:text-left">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-300 text-slate-950 font-black text-xs md:text-sm">
                  💯 完全免費免收費 API · 搭配 iPad 原生 ChatGPT 語音最自然！
                </span>
                <h2 className="text-2xl md:text-4xl font-black text-white leading-tight">
                  ChatGPT 中英雙語協作課程板（4 週 8 堂課）
                </h2>
                <p className="text-sm md:text-base text-teal-50 font-medium max-w-2xl">
                  左邊開 iPad 的 ChatGPT 語音用「中文引導＋英文開口＋滿滿誇獎」，右邊開這裡一鍵複製今日課表、看大單字卡、親手變甜點＆加速星光賽車領星星！
                </p>
                <p className="text-xs font-extrabold text-yellow-200">
                  🏅 目前探險進度：已完成 {completedLessonIds.length} / {CHATGPT_LESSONS.length} 堂課
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleEnterMode('chatgpt')}
                className="shrink-0 flex items-center gap-2.5 px-7 py-4 rounded-2xl bg-gradient-to-r from-yellow-300 via-pink-400 to-purple-500 text-purple-950 font-black text-lg md:text-xl shadow-2xl hover:scale-105 active:scale-95 transition cursor-pointer"
              >
                <MessageCircleHeart className="w-6 h-6" />
                進入 8 堂課協作板 ✨
              </button>
            </section>

            {/* Choose Your Bestie Partner */}
            <section className="glass-panel rounded-[2rem] p-5 md:p-6 shadow-2xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-pink-500/30 border border-pink-300/50 text-pink-100 font-bold text-xs md:text-sm mb-2">
                    <Sparkles className="w-4 h-4" /> 歡迎回來，{settings.childName || 'Little Star'}！
                  </span>
                  <h2 className="text-xl md:text-2xl font-black text-white">
                    今天想選哪一位好夥伴陪妳上課？
                  </h2>
                </div>
                <div className="text-xs md:text-sm font-bold text-teal-200 bg-teal-500/20 border border-teal-300/40 px-4 py-2 rounded-2xl">
                  🎀 存星星幣可以去改裝屋買蝴蝶結和公主皇冠！
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(['kuro', 'stella'] as const).map((cid) => {
                  const c = CHARACTERS[cid];
                  const selected = character === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => handleSelectCharacter(cid)}
                      className={`text-left rounded-3xl p-4 border-3 transition-all flex items-center gap-4 cursor-pointer active:scale-[0.98] ${
                        selected
                          ? `bg-gradient-to-r ${c.accentFrom}/45 ${c.accentTo}/45 border-yellow-200 shadow-2xl scale-[1.01]`
                          : 'bg-white/8 border-white/20 hover:bg-white/15'
                      }`}
                    >
                      <img
                        src={c.avatar}
                        alt={c.name}
                        className={`w-24 h-24 md:w-28 md:h-28 rounded-full object-cover border-4 shrink-0 shadow-xl ${
                          selected ? 'border-yellow-200' : 'border-white/70'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xl md:text-2xl font-black text-white">{c.name}</span>
                          {selected && (
                            <span className="px-2.5 py-0.5 rounded-full bg-yellow-300 text-purple-950 font-black text-xs">
                              已選擇陪玩 ✨
                            </span>
                          )}
                        </div>
                        <p className="text-xs md:text-sm font-bold text-pink-200">{c.englishName}</p>
                        <p className="text-xs md:text-sm text-purple-100 mt-1">{c.tagline}</p>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-yellow-200 mt-2">
                          <Volume2 className="w-3.5 h-3.5" /> 點擊打招呼
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Secondary Fun Rooms (100% Free Offline / Toy Modes) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Star Garage */}
              <button
                type="button"
                onClick={() => handleEnterMode('garage')}
                className="group relative overflow-hidden rounded-[2rem] p-6 text-left border-3 border-yellow-300/60 bg-gradient-to-br from-amber-500/70 via-pink-500/75 to-purple-600/80 shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer min-h-[170px] flex flex-col justify-between"
              >
                <div className="flex items-start justify-between">
                  <span className="px-3 py-1 rounded-full bg-yellow-300 text-purple-950 text-xs font-black">
                    獎勵商店 · 已收集 {ownedIds.length}/{GARAGE_ITEMS.length}
                  </span>
                  <span className="text-5xl group-hover:scale-110 transition">🎀</span>
                </div>
                <div>
                  <h3 className="text-2xl font-black text-white">星光改裝屋＆貼紙</h3>
                  <p className="text-sm text-yellow-100 font-medium mt-1">
                    花上課賺到的星星幣買庫洛紫蝴蝶結尾翼、公主皇冠和星星夥伴！
                  </p>
                </div>
              </button>

              {/* Vocab Flashcards */}
              <button
                type="button"
                onClick={() => handleEnterMode('warmup')}
                className="group relative overflow-hidden rounded-[2rem] p-6 text-left border-3 border-purple-300/50 bg-gradient-to-br from-violet-600/80 via-purple-600/75 to-fuchsia-600/80 shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer min-h-[170px] flex flex-col justify-between"
              >
                <div className="flex items-start justify-between">
                  <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold">
                    課前預習 · 32 張圖卡
                  </span>
                  <span className="text-5xl group-hover:scale-110 transition">🃏</span>
                </div>
                <div>
                  <h3 className="text-2xl font-black text-white">單字魔法圖卡屋</h3>
                  <p className="text-sm text-purple-100 font-medium mt-1">
                    4 大主題圖文單字短句，搭配爸媽或自己課前輕鬆暖身！
                  </p>
                </div>
              </button>

              {/* Free Offline Kart Toy */}
              <button
                type="button"
                onClick={() => handleEnterMode('kart')}
                className="group relative overflow-hidden rounded-[2rem] p-6 text-left border-3 border-teal-300/60 shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer min-h-[170px] flex flex-col justify-between"
              >
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-55 group-hover:scale-105 transition duration-500"
                  style={{ backgroundImage: 'url(./art/galaxy-track-bg.jpg)' }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-indigo-950/90 via-indigo-900/55 to-teal-900/35" />
                <div className="relative z-10 flex items-start justify-between">
                  <span className="px-3 py-1 rounded-full bg-teal-500/75 text-xs font-extrabold">
                    小遊戲 · 免 API 免費玩
                  </span>
                  <span className="text-5xl group-hover:scale-110 transition">🏎️</span>
                </div>
                <div className="relative z-10">
                  <h3 className="text-2xl font-black text-white">彩虹星道賽車遊戲</h3>
                  <p className="text-sm text-teal-100 font-medium mt-1">
                    跟爸媽或 ChatGPT 唸出加速咒語，點一下看星光賽車衝過終點！
                  </p>
                </div>
              </button>
            </section>

            {/* Quick Wed/Fri 90-Minute Rhythm Strip */}
            <section className="glass-panel rounded-3xl p-4 md:p-5">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                <h3 className="font-extrabold text-yellow-200 text-base flex items-center gap-2">
                  📅 週三／週五 90 分鐘開心練習路線圖
                </h3>
                <span className="text-xs text-purple-200 font-bold">
                  每階段完成都可以去家長戰報打勾喔 ✨
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {WED_FRI_SESSION_STAGES.map((stage, i) => {
                  const done = completedStageIds.includes(stage.id);
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => {
                        if (stage.recommendedMode === 'break') {
                          setBreakSecondsLeft(15 * 60);
                          setBreakMode(true);
                        } else {
                          handleEnterMode('chatgpt');
                        }
                      }}
                      className={`rounded-2xl p-3 text-left border transition cursor-pointer active:scale-95 ${
                        done
                          ? 'bg-emerald-500/25 border-emerald-300/60'
                          : 'bg-white/10 border-white/20 hover:bg-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{stage.emoji}</span>
                        <span className="text-[11px] font-extrabold text-yellow-200">
                          {stage.minutes}分
                        </span>
                      </div>
                      <p className="text-xs md:text-sm font-extrabold text-white mt-1.5 leading-snug">
                        {i + 1}. {stage.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {mode === 'chatgpt' && (
          <ChatGptLessonBoard
            completedLessonIds={completedLessonIds}
            equippedEmojis={equippedEmojis}
            onCompleteLesson={(lessonId) =>
              setCompletedLessonIds((prev) =>
                prev.includes(lessonId) ? prev : [...prev, lessonId]
              )
            }
            onEarnStars={handleEarnStars}
            onStartBreak={(prompt) => {
              setBreakDrawingPrompt(prompt);
              setBreakSecondsLeft(15 * 60);
              setBreakMode(true);
            }}
            onGoGarage={() => setMode('garage')}
            onBack={() => setMode('home')}
          />
        )}

        {mode === 'live' && (
          <LiveVoiceRoom
            character={character}
            initialScene={liveScene}
            settings={settings}
            onUpdateSettings={setSettings}
            equippedEmojis={equippedEmojis}
            onEarnStars={handleEarnStars}
            onOpenParentSettings={() => setParentOpen(true)}
            onGoGarage={() => setMode('garage')}
            onBack={() => setMode('home')}
          />
        )}

        {mode === 'warmup' && (
          <WarmupMode
            character={character}
            settings={settings}
            masteredWords={masteredWords}
            equippedEmojis={equippedEmojis}
            onMasterWord={handleMasterWord}
            onBack={() => setMode('home')}
          />
        )}

        {mode === 'cafe' && (
          <CafeMode
            character={character}
            settings={settings}
            equippedEmojis={equippedEmojis}
            onEarnStars={handleEarnStars}
            onBack={() => setMode('home')}
          />
        )}

        {mode === 'kart' && (
          <KartMode
            character={character}
            settings={settings}
            equippedEmojis={equippedEmojis}
            onEarnStars={handleEarnStars}
            onGoGarage={() => setMode('garage')}
            onBack={() => setMode('home')}
          />
        )}

        {mode === 'garage' && (
          <GarageMode
            character={character}
            settings={settings}
            stars={stars}
            ownedIds={ownedIds}
            equippedIds={equippedIds}
            onBuyItem={handleBuyItem}
            onToggleEquip={handleToggleEquip}
            onBack={() => setMode('home')}
          />
        )}
      </main>

      {/* Screen-Off Eye Rest + Drawing Break Overlay (for the 15-min middle break) */}
      {breakMode && (
        <div className="fixed inset-0 z-50 bg-[#140d33]/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center space-y-5">
          <img
            src={CHARACTERS[character].avatar}
            alt="Resting"
            className="w-36 h-36 rounded-full border-4 border-teal-200 object-cover shadow-2xl animate-float"
          />
          <div className="space-y-2 max-w-lg">
            <span className="inline-block px-4 py-1 rounded-full bg-teal-400/25 border border-teal-200/50 text-teal-200 font-bold text-sm">
              👀 護眼小休息＋紙上畫畫時間
            </span>
            <h2 className="text-3xl md:text-4xl font-black text-white">
              {CHARACTERS[character].name}去喝水休息一下囉！
            </h2>
            <p className="text-lg text-purple-100 font-bold">
              🎨 離線小任務：{breakDrawingPrompt}
            </p>
          </div>
          <div className="text-5xl md:text-6xl font-black font-mono text-yellow-200 bg-white/10 px-8 py-4 rounded-3xl border-2 border-yellow-200/40">
            {breakMin}:{breakSec}
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.playSparkle();
              setBreakMode(false);
            }}
            className="flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-500 font-black text-lg shadow-xl cursor-pointer active:scale-95"
          >
            <Play className="w-5 h-5 fill-white" />
            我休息畫好了！繼續冒險 ✨
          </button>
        </div>
      )}

      {/* Parent Modal */}
      <ParentModal
        isOpen={parentOpen}
        onClose={() => setParentOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
        records={records}
        onClearRecords={() => setRecords([])}
        completedStageIds={completedStageIds}
        onToggleStage={(stageId) =>
          setCompletedStageIds((prev) =>
            prev.includes(stageId) ? prev.filter((id) => id !== stageId) : [...prev, stageId]
          )
        }
        onJumpToMode={(target) => {
          if (target === 'break') {
            setBreakSecondsLeft(15 * 60);
            setBreakMode(true);
          } else {
            handleEnterMode(target);
          }
        }}
        serverHealth={serverHealth}
      />
    </div>
  );
}
