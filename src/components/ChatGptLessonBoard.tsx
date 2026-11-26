import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Copy,
  Check,
  Sparkles,
  Trophy,
  Coffee,
  BookOpen,
  Star,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { CharacterId, PraiseRecord } from '../types';
import { CAFE_VISUAL_ITEMS, CHARACTERS } from '../data/curriculum';
import {
  CHATGPT_LESSONS,
  CHATGPT_MASTER_SYSTEM_PROMPT,
  CHATGPT_REPORT_PROMPT,
  type ChatGptLesson,
} from '../data/chatgptCurriculum';
import { ensureAudioUnlocked, sfx } from '../utils/audio';

interface ChatGptLessonBoardProps {
  completedLessonIds: string[];
  equippedEmojis: string[];
  onCompleteLesson: (lessonId: string) => void;
  onEarnStars: (stars: number, record: PraiseRecord) => void;
  onStartBreak: (drawingPrompt: string) => void;
  onGoGarage: () => void;
  onBack: () => void;
}

export const ChatGptLessonBoard: React.FC<ChatGptLessonBoardProps> = ({
  completedLessonIds,
  equippedEmojis,
  onCompleteLesson,
  onEarnStars,
  onStartBreak,
  onGoGarage,
  onBack,
}) => {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(CHATGPT_LESSONS[0].id);
  const [copiedWhich, setCopiedWhich] = useState<'master' | 'lesson' | 'report' | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState<boolean>(true);
  const [todaySpokenCount, setTodaySpokenCount] = useState<number>(0);
  const [lastPraiseMsg, setLastPraiseMsg] = useState<string>(
    '在旁邊打開 iPad 的 ChatGPT 語音模式，每開口講一次英文就點按鈕領星星＆放煙火！'
  );

  // Free interactive visual playboard synced by the child's own joyful taps!
  const [trayItems, setTrayItems] = useState<string[]>(['cupcake']);
  const [kartStep, setKartStep] = useState<number>(0);
  const [kartZooming, setKartZooming] = useState<boolean>(false);

  const lesson: ChatGptLesson =
    CHATGPT_LESSONS.find((l) => l.id === selectedLessonId) || CHATGPT_LESSONS[0];
  const charInfo = CHARACTERS[lesson.character];
  const isCompleted = completedLessonIds.includes(lesson.id);

  const copyText = async (text: string, which: 'master' | 'lesson' | 'report') => {
    await ensureAudioUnlocked();
    sfx.playPop();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedWhich(which);
    setTimeout(() => setCopiedWhich(null), 2600);
  };

  const handleTapWordReward = async (
    english: string,
    zh: string,
    cafeItemKey?: string
  ) => {
    await ensureAudioUnlocked();
    sfx.playSparkle();
    confetti({
      particleCount: 55,
      spread: 72,
      origin: { y: 0.62 },
      colors: ['#f472b6', '#c084fc', '#fde047', '#5eead4'],
    });

    if (cafeItemKey && CAFE_VISUAL_ITEMS[cafeItemKey]) {
      setTrayItems((prev) => [...prev.slice(-7), cafeItemKey]);
    }

    setTodaySpokenCount((c) => c + 1);
    setLastPraiseMsg(`🎉 太棒了！妳勇敢開口說了「${english}」（${zh}）！獲得 +5⭐！`);

    onEarnStars(5, {
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
      mode: 'chatgpt',
      character: lesson.character as CharacterId,
      childSaid: `${english} (${zh})`,
      englishUsed: english,
      praiseTitle: '🌟 ChatGPT 語音勇敢開口！',
      parentTipZh: `寶貝跟 ChatGPT 老師一起練習並說出了「${english}」，快給她一個大讚美！`,
      stars: 5,
    });
  };

  const handleKartBoostTap = async () => {
    await ensureAudioUnlocked();
    sfx.playBoost();
    setKartZooming(true);
    setTimeout(() => setKartZooming(false), 750);

    const next = Math.min(5, kartStep + 1);
    setKartStep(next);
    setTodaySpokenCount((c) => c + 1);

    if (next === 5 && kartStep < 5) {
      sfx.playFanfare();
      confetti({
        particleCount: 130,
        spread: 100,
        origin: { y: 0.5 },
        colors: ['#fde047', '#5eead4', '#f472b6', '#c084fc'],
      });
      setLastPraiseMsg('🏆 哇呼！！衝過全部 5 道星門拿到冠軍獎盃啦！獲得 +15⭐！');
      onEarnStars(15, {
        id: `${Date.now()}-${Math.random()}`,
        timestamp: Date.now(),
        mode: 'chatgpt',
        character: 'stella',
        childSaid: `完成「${lesson.title}」銀河賽車衝刺！`,
        englishUsed: 'We win!',
        praiseTitle: '🏆 銀河賽車第一名！',
        parentTipZh: `寶貝跟著 ChatGPT 完成 5 道賽車英文關卡，太厲害了！`,
        stars: 15,
      });
    } else {
      confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.6 },
        colors: ['#5eead4', '#fde047', '#f472b6'],
      });
      setLastPraiseMsg(`🚀 星光加速成功！（第 ${next} / 5 星門）獲得 +5⭐！`);
      onEarnStars(5, {
        id: `${Date.now()}-${Math.random()}`,
        timestamp: Date.now(),
        mode: 'chatgpt',
        character: 'stella',
        childSaid: `通過第 ${next} 道英文星門`,
        englishUsed: 'Go! Go! Go!',
        praiseTitle: '⚡ 星光加速小領航員！',
        parentTipZh: `寶貝用英文幫星光公主加速衝過第 ${next} 關，聲音超有精神！`,
        stars: 5,
      });
    }
  };

  const handleFinishLessonStamp = async () => {
    await ensureAudioUnlocked();
    sfx.playFanfare();
    confetti({
      particleCount: 140,
      spread: 110,
      origin: { y: 0.5 },
      colors: ['#fde047', '#f472b6', '#c084fc', '#5eead4'],
    });
    if (!isCompleted) {
      onCompleteLesson(lesson.id);
      onEarnStars(20, {
        id: `${Date.now()}-${Math.random()}`,
        timestamp: Date.now(),
        mode: 'chatgpt',
        character: lesson.character,
        childSaid: `完成第 ${lesson.number} 堂課：${lesson.title}`,
        englishUsed: lesson.targetWords.map((w) => w.english).slice(0, 3).join(', '),
        praiseTitle: `🏅 完成第 ${lesson.number} 堂星光課程！`,
        parentTipZh: `寶貝完成整堂「${lesson.title}」中英互動課，獲得 20 顆完課大獎勵星星！`,
        stars: 20,
      });
      setLastPraiseMsg(`🏅 蓋章成功！完成第 ${lesson.number} 堂課，獲得完課大獎勵 +20⭐！`);
    } else {
      setLastPraiseMsg(`✨ 這堂課已經蓋過星光章囉！複習一樣超棒的！`);
    }
  };

  const kartPct = Math.round((kartStep / 5) * 100);

  return (
    <div className="relative min-h-[calc(100vh-76px)]">
      {lesson.boardType === 'cafe' && (
        <div
          className="fixed inset-0 bg-cover bg-center z-0 opacity-30 pointer-events-none"
          style={{ backgroundImage: 'url(./art/cafe-bg.jpg)' }}
        />
      )}
      {lesson.boardType === 'kart' && (
        <div
          className="fixed inset-0 bg-cover bg-center z-0 opacity-35 pointer-events-none"
          style={{ backgroundImage: 'url(./art/galaxy-track-bg.jpg)' }}
        />
      )}
      <div className="fixed inset-0 bg-gradient-to-b from-[#160f38]/82 via-[#20144c]/75 to-[#150e34]/92 z-0 pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 pb-10 pt-3 space-y-4">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-bold active:scale-95 transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
            回星光基地
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3.5 py-1.5 rounded-full bg-emerald-400/25 border border-emerald-300/60 text-emerald-100 font-extrabold text-xs md:text-sm">
              💯 100% 免費・免收費 API・搭配 iPad ChatGPT App 使用
            </span>
            <span className="px-3.5 py-1.5 rounded-full bg-yellow-400/20 border border-yellow-300/50 text-yellow-200 font-extrabold text-xs md:text-sm">
              🏅 已完課：{completedLessonIds.length} / {CHATGPT_LESSONS.length} 堂
            </span>
          </div>
        </div>

        {/* Collapsible 1-Minute Setup Guide for ChatGPT App on iPad Pro */}
        <div className="glass-panel rounded-3xl overflow-hidden border-2 border-teal-300/45">
          <button
            type="button"
            onClick={() => setShowSetupGuide((s) => !s)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left bg-gradient-to-r from-teal-500/25 to-purple-600/25 cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">💬</span>
              <div>
                <h2 className="font-black text-base md:text-lg text-white">
                  怎麼跟 iPad 的 ChatGPT App 協作上課？（零 API 費用・3 步驟就上手）
                </h2>
                <p className="text-xs text-teal-100">
                  左邊開 ChatGPT 語音用「中文引導＋英文對話」，右邊開這頁看單字卡、變甜點、衝賽車領星星！
                </p>
              </div>
            </div>
            {showSetupGuide ? (
              <ChevronUp className="w-5 h-5 text-teal-200 shrink-0" />
            ) : (
              <ChevronDown className="w-5 h-5 text-teal-200 shrink-0" />
            )}
          </button>

          {showSetupGuide && (
            <div className="p-4 md:p-5 space-y-3 border-t border-white/10">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                <div className="rounded-2xl bg-white/8 border border-white/15 p-3.5 space-y-2">
                  <p className="font-black text-yellow-200">步驟 1：建立專屬老師（只需做 1 次）</p>
                  <p className="text-xs text-purple-100 leading-relaxed">
                    點右方按鈕複製「總指令」→ 打開 iPad 的 <strong>ChatGPT App</strong> → 新增一個 <strong>Project（專案）</strong>（或開新對話直接貼上），以後 ChatGPT 就會永遠記得用「溫柔中英雙語＋超愛誇獎」的方式教女兒！
                  </p>
                  <button
                    type="button"
                    onClick={() => copyText(CHATGPT_MASTER_SYSTEM_PROMPT, 'master')}
                    className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    {copiedWhich === 'master' ? (
                      <>
                        <Check className="w-4 h-4" /> 已複製總指令！快去貼給 ChatGPT
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" /> 一鍵複製「ChatGPT 老師總指令」
                      </>
                    )}
                  </button>
                </div>

                <div className="rounded-2xl bg-white/8 border border-white/15 p-3.5 space-y-2">
                  <p className="font-black text-pink-200">步驟 2：每週三／五貼上今日課程</p>
                  <p className="text-xs text-purple-100 leading-relaxed">
                    在下方點選今天的課堂（第 1～8 堂）→ 按「📋 複製本堂開課指令」貼到 ChatGPT → 點 ChatGPT 右下角的 <strong>語音通話圖示</strong>，就能立刻用最自然的真人語音開始中英雙語上課！
                  </p>
                </div>

                <div className="rounded-2xl bg-white/8 border border-white/15 p-3.5 space-y-2">
                  <p className="font-black text-teal-200">步驟 3：iPad 分割畫面一起玩！</p>
                  <p className="text-xs text-purple-100 leading-relaxed">
                    iPad Pro 點螢幕最上方「⋯」選 <strong>分割顯示（Split View）</strong>：一邊放 ChatGPT 語音，一邊放這個遊戲板！每當 ChatGPT 誇獎她時，讓她親手點單字卡變甜點、加速賽車、存星星去買庫洛配件！
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4-Week 8-Lesson Roadmap Selector */}
        <div className="glass-panel rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="font-black text-yellow-200 text-base flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              一個月 8 堂課星光探險地圖（每週三、五各 1.5 小時）
            </h3>
            <span className="text-xs text-purple-200 font-bold">
              點任一堂課切換今日劇本與互動遊戲板
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {CHATGPT_LESSONS.map((l) => {
              const active = l.id === lesson.id;
              const done = completedLessonIds.includes(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    sfx.playPop();
                    setSelectedLessonId(l.id);
                    setKartStep(0);
                  }}
                  className={`relative text-left rounded-2xl p-3 border-2 transition cursor-pointer active:scale-95 ${
                    active
                      ? 'bg-gradient-to-br from-pink-500/55 to-purple-600/65 border-yellow-200 shadow-xl scale-[1.02]'
                      : done
                      ? 'bg-emerald-500/20 border-emerald-300/50 hover:bg-emerald-500/30'
                      : 'bg-white/8 border-white/15 hover:bg-white/15'
                  }`}
                >
                  {done && (
                    <span className="absolute top-2 right-2 text-base" title="已完課蓋章！">
                      🏅
                    </span>
                  )}
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-yellow-200">
                    <span className="text-xl">{l.emoji}</span>
                    <span>
                      {l.weekLabel} · {l.dayLabel.slice(0, 2)}
                    </span>
                  </div>
                  <p className="font-extrabold text-sm text-white mt-1 leading-snug line-clamp-2">
                    第{l.number}堂：{l.title}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Lesson Split Workspace: Left = Copy Prompt + Target Cards, Right = Interactive Visual Toy */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: Today's Lesson Card + 1-Click ChatGPT Prompt + Bilingual Word Cards */}
          <div className="lg:col-span-7 glass-panel rounded-[2rem] p-5 space-y-4">
            {/* Lesson Header */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="relative shrink-0 self-start">
                <img
                  src={charInfo.avatar}
                  alt={charInfo.name}
                  className="w-20 h-20 md:w-24 md:h-24 rounded-full object-cover border-4 border-yellow-200 shadow-xl animate-float"
                />
                {equippedEmojis[0] && (
                  <span className="absolute -top-2 -right-2 text-2xl">{equippedEmojis[0]}</span>
                )}
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-pink-500/40 border border-pink-200/60 text-xs font-black text-pink-100">
                    {lesson.weekLabel} · {lesson.dayLabel}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-500/30 border border-teal-200/50 text-xs font-bold text-teal-100">
                    {lesson.englishRatioLabel}
                  </span>
                </div>
                <h2 className="text-xl md:text-2xl font-black text-white">
                  第 {lesson.number} 堂：{lesson.title}
                </h2>
                <p className="text-sm text-purple-200 font-medium">{lesson.subtitle}</p>
              </div>
            </div>

            {/* Big 1-Click Copy Today's Lesson Prompt for ChatGPT */}
            <div className="rounded-2xl bg-gradient-to-r from-emerald-500/25 via-teal-500/25 to-cyan-500/25 border-2 border-teal-300/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-black text-teal-100 text-sm md:text-base">
                  📋 上課第一步：複製本堂課劇本貼給 ChatGPT！
                </p>
                <p className="text-xs text-teal-200/90 mt-0.5">
                  貼上後直接點 ChatGPT 語音圖示，它就會照這堂課的單字與中英比例帶她玩～
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(lesson.lessonPrompt, 'lesson')}
                className="shrink-0 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 font-black text-sm md:text-base shadow-xl hover:scale-105 active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedWhich === 'lesson' ? (
                  <>
                    <Check className="w-5 h-5" /> 已複製！去貼到 ChatGPT ✨
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5" /> 複製第 {lesson.number} 堂開課指令
                  </>
                )}
              </button>
            </div>

            {/* Bilingual Target Words (Tap after saying it to ChatGPT to burst stars!) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-yellow-200 text-sm md:text-base flex items-center gap-1.5">
                  <span>🪄</span> 本堂魔法單字卡（跟 ChatGPT 唸完就點它領 +5⭐！）
                </h4>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {lesson.targetWords.map((w) => (
                  <button
                    key={w.english}
                    type="button"
                    onClick={() => handleTapWordReward(w.english, w.zh, w.cafeItemKey)}
                    className="rounded-2xl bg-white/12 hover:bg-pink-500/35 border-2 border-purple-200/35 hover:border-yellow-200 p-3 text-center transition cursor-pointer active:scale-95 flex flex-col items-center gap-0.5"
                  >
                    <span className="text-3xl drop-shadow">{w.emoji}</span>
                    <span className="text-lg font-black text-white leading-tight">{w.english}</span>
                    <span className="text-xs font-bold text-purple-200">{w.zh}</span>
                    <span className="mt-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-yellow-300/25 text-yellow-200">
                      唸完點我 +5⭐
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Target Sentences */}
            <div className="space-y-2">
              <h4 className="font-extrabold text-pink-200 text-sm">
                💬 本堂挑戰魔法短句（講出整句超厲害！）
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {lesson.targetSentences.map((s) => (
                  <button
                    key={s.english}
                    type="button"
                    onClick={() => handleTapWordReward(s.english, s.zh)}
                    className="text-left rounded-2xl bg-purple-500/25 hover:bg-purple-500/40 border border-pink-300/45 px-4 py-3 cursor-pointer active:scale-95 transition"
                  >
                    <p className="text-base font-black text-white">“{s.english}”</p>
                    <p className="text-xs text-pink-200 font-bold mt-0.5">
                      {s.zh} · 點擊領 +5⭐
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Interactive Visual Toy Board (Dessert Tray / Kart Track / Praise Counter) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Joyful Praise Banner */}
            <div className="glass-panel rounded-[2rem] p-5 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-yellow-200 text-base flex items-center gap-1.5">
                    <Sparkles className="w-5 h-5" /> 互動遊戲獎勵舞台
                  </span>
                  <span className="px-3 py-1 rounded-full bg-pink-500/35 border border-pink-300/50 text-xs font-black text-pink-100">
                    本堂已開口 {todaySpokenCount} 次！
                  </span>
                </div>
                <div className="rounded-2xl bg-white/12 border border-yellow-200/40 px-4 py-3 text-sm font-bold text-yellow-100">
                  {lastPraiseMsg}
                </div>
              </div>

              {/* Dynamic Toy Visual based on Lesson Type */}
              {lesson.boardType === 'cafe' && (
                <div className="space-y-2.5">
                  <p className="text-xs font-extrabold text-pink-200">
                    🧁 庫洛咪咪魔法甜點餐盤（點左邊甜點單字或下方按鈕就會變出來！）
                  </p>
                  <div className="min-h-[140px] rounded-2xl bg-gradient-to-br from-purple-950/70 to-pink-950/60 border-2 border-pink-300/40 p-3 flex flex-wrap items-center justify-center gap-2.5">
                    {trayItems.map((k, idx) => {
                      const v = CAFE_VISUAL_ITEMS[k] || CAFE_VISUAL_ITEMS.cupcake;
                      return (
                        <div
                          key={`${k}-${idx}`}
                          className={`animate-pop-in flex flex-col items-center px-3 py-2 rounded-2xl border ${v.color}`}
                        >
                          <span className="text-3xl">{v.emoji}</span>
                          <span className="text-[11px] font-bold text-white">{v.label}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setTrayItems(['cupcake'])}
                      className="text-xs text-purple-200 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> 清空餐盤重新點餐
                    </button>
                  </div>
                </div>
              )}

              {lesson.boardType === 'kart' && (
                <div className="space-y-3">
                  <p className="text-xs font-extrabold text-teal-200">
                    🏎️ 星光公主彩虹賽道（每跟 ChatGPT 過一關就按下方加速衝刺！）
                  </p>
                  <div className="relative pt-14 pb-3 px-2">
                    <div className="h-4 rounded-full bg-white/15 border border-white/25 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-pink-400 via-yellow-300 to-teal-300 transition-all duration-700"
                        style={{ width: `${Math.max(10, kartPct)}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-2 text-lg">
                      {[1, 2, 3, 4, 5].map((g) => (
                        <span key={g} className={kartStep >= g ? 'scale-110' : 'opacity-45'}>
                          {kartStep >= g ? '⭐' : g === 5 ? '🏆' : '🌟'}
                        </span>
                      ))}
                    </div>
                    <div
                      className="absolute top-0 transition-all duration-700 ease-out"
                      style={{ left: `calc(${Math.min(78, Math.max(2, kartPct * 0.76))}%)` }}
                    >
                      <img
                        src="./art/starlight-kart.jpg"
                        alt="Starlight Kart"
                        className={`w-16 h-16 rounded-2xl object-cover border-2 border-yellow-200 shadow-xl ${
                          kartZooming ? 'animate-kart-zoom' : 'animate-float'
                        }`}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleKartBoostTap}
                      className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-teal-400 via-cyan-400 to-indigo-400 text-slate-950 font-black text-base shadow-xl hover:scale-[1.02] active:scale-95 transition cursor-pointer"
                    >
                      ⚡ 我唸出英文了！啟動星光加速！
                    </button>
                    {kartStep >= 5 && (
                      <button
                        type="button"
                        onClick={() => setKartStep(0)}
                        className="px-4 rounded-2xl bg-white/15 hover:bg-white/25 font-bold text-xs cursor-pointer"
                      >
                        再跑一圈
                      </button>
                    )}
                  </div>
                </div>
              )}

              {lesson.boardType === 'story' && (
                <div className="rounded-2xl bg-gradient-to-br from-purple-900/50 to-pink-900/40 border-2 border-purple-300/35 p-5 text-center space-y-3">
                  <img
                    src="./art/starlight-kart.jpg"
                    alt="Starlight Reward"
                    className="w-28 h-28 mx-auto rounded-3xl object-cover border-3 border-yellow-200 shadow-xl animate-float"
                  />
                  <p className="text-sm font-bold text-purple-100">
                    每當 ChatGPT 誇獎妳時，按下下面大按鈕放煙火領星星，存夠就能去改裝屋買庫洛蝴蝶結和皇冠！
                  </p>
                </div>
              )}

              {/* Giant Universal "I Spoke English! Give Me Stars!" Button */}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    handleTapWordReward(
                      lesson.targetWords[todaySpokenCount % lesson.targetWords.length].english,
                      '勇敢開口聊天'
                    )
                  }
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-yellow-300 via-pink-400 to-purple-500 text-purple-950 font-black text-lg shadow-2xl hover:scale-[1.02] active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Star className="w-6 h-6 fill-purple-950" />
                  我剛開口講英文了！放煙火領 +5⭐
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onStartBreak(lesson.drawingMission)}
                    className="py-2.5 px-3 rounded-2xl bg-teal-500/25 hover:bg-teal-500/40 border border-teal-300/50 text-teal-100 font-extrabold text-xs md:text-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Coffee className="w-4 h-4" />
                    中場 15 分鐘畫畫休息
                  </button>
                  <button
                    type="button"
                    onClick={onGoGarage}
                    className="py-2.5 px-3 rounded-2xl bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300/50 text-amber-100 font-extrabold text-xs md:text-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Trophy className="w-4 h-4" />
                    去改裝屋花星星 🎀
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Finish & Parent Report Card */}
            <div className="glass-panel rounded-3xl p-4 space-y-2.5">
              <p className="text-xs font-bold text-purple-200">
                🎨 本堂中場畫畫任務：{lesson.drawingMission}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleFinishLessonStamp}
                  className={`py-3 px-4 rounded-2xl font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition ${
                    isCompleted
                      ? 'bg-emerald-500/40 border-2 border-emerald-300 text-emerald-100'
                      : 'bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-lg'
                  }`}
                >
                  🏅 {isCompleted ? '本堂已蓋星光章！' : '下課蓋章領 +20⭐'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(CHATGPT_REPORT_PROMPT, 'report')}
                  className="py-3 px-4 rounded-2xl bg-white/12 hover:bg-white/22 border border-white/25 text-yellow-100 font-extrabold text-xs md:text-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  {copiedWhich === 'report' ? (
                    <>
                      <Check className="w-4 h-4" /> 已複製戰報指令！
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> 複製「下課誇誇戰報」指令
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
