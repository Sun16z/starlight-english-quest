import React, { useState } from 'react';
import { X, Award, Calendar, Settings as SettingsIcon, Trash2, Sparkles, Wifi, KeyRound } from 'lucide-react';
import type { AppSettings, GameMode, PraiseRecord } from '../types';
import { WED_FRI_SESSION_STAGES } from '../data/curriculum';
import { testGeminiApiKey, type ServerHealth } from '../utils/aiClient';
import { NATURAL_VOICE_OPTIONS } from '../utils/geminiLive';
import type { LiveVoiceName } from '../types';

interface ParentModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  records: PraiseRecord[];
  onClearRecords: () => void;
  completedStageIds: string[];
  onToggleStage: (stageId: string) => void;
  onJumpToMode: (mode: GameMode | 'break') => void;
  serverHealth: ServerHealth | null;
}

export const ParentModal: React.FC<ParentModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  records,
  onClearRecords,
  completedStageIds,
  onToggleStage,
  onJumpToMode,
  serverHealth,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [mathAnswer, setMathAnswer] = useState('');
  const [tab, setTab] = useState<'praise' | 'schedule' | 'settings'>('praise');
  const [keyTestMsg, setKeyTestMsg] = useState<string>('');
  const [testingKey, setTestingKey] = useState(false);

  if (!isOpen) return null;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayRecords = records.filter((r) => r.timestamp >= todayStart.getTime());
  const totalTodayStars = todayRecords.reduce((acc, r) => acc + r.stars, 0);
  const uniqueEnglish = Array.from(
    new Set(todayRecords.map((r) => r.englishUsed).filter(Boolean))
  );

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (mathAnswer.trim() === '15') {
      setUnlocked(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-3xl bg-[#1f1646] border-2 border-purple-300/40 shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-purple-700/70 to-indigo-700/70 border-b border-white/15 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              👨‍👩‍👧 家長專區 & 今日誇誇戰報
            </h2>
            <p className="text-xs text-purple-200">
              追蹤女兒今天開口說的每一句英文，並調整週三／週五 90 分鐘課程節奏
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="p-8 text-center space-y-4">
            <div className="text-5xl">🔐</div>
            <h3 className="text-xl font-extrabold text-white">爸媽小密碼（防止寶貝誤觸）</h3>
            <p className="text-purple-200 text-sm">請問 8 + 7 等於多少？</p>
            <div className="flex justify-center gap-3">
              <input
                type="number"
                inputMode="numeric"
                value={mathAnswer}
                onChange={(e) => setMathAnswer(e.target.value)}
                placeholder="輸入答案"
                className="w-32 px-4 py-2.5 rounded-2xl bg-white/10 border-2 border-purple-300/50 text-center text-xl font-black text-white focus:outline-none focus:border-pink-400"
                autoFocus
              />
              <button
                type="submit"
                className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-pink-500 to-purple-500 font-extrabold cursor-pointer"
              >
                解鎖進入
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex border-b border-white/15 px-4 pt-3 gap-2">
              <button
                type="button"
                onClick={() => setTab('praise')}
                className={`px-4 py-2.5 rounded-t-2xl font-bold text-sm flex items-center gap-1.5 cursor-pointer ${
                  tab === 'praise'
                    ? 'bg-white/15 text-yellow-200 border-t-2 border-x-2 border-purple-300/40'
                    : 'text-purple-200 hover:text-white'
                }`}
              >
                <Award className="w-4 h-4" /> 今日誇誇戰報 ({todayRecords.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('schedule')}
                className={`px-4 py-2.5 rounded-t-2xl font-bold text-sm flex items-center gap-1.5 cursor-pointer ${
                  tab === 'schedule'
                    ? 'bg-white/15 text-teal-200 border-t-2 border-x-2 border-purple-300/40'
                    : 'text-purple-200 hover:text-white'
                }`}
              >
                <Calendar className="w-4 h-4" /> 週三／五 90 分鐘課表
              </button>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className={`px-4 py-2.5 rounded-t-2xl font-bold text-sm flex items-center gap-1.5 cursor-pointer ${
                  tab === 'settings'
                    ? 'bg-white/15 text-pink-200 border-t-2 border-x-2 border-purple-300/40'
                    : 'text-purple-200 hover:text-white'
                }`}
              >
                <SettingsIcon className="w-4 h-4" /> 難度與 AI 設定
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {tab === 'praise' && (
                <>
                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-pink-500/20 border border-pink-300/40 p-3.5 text-center">
                      <p className="text-xs text-pink-200 font-bold">今日開口次數</p>
                      <p className="text-3xl font-black text-white mt-1">{todayRecords.length} 次</p>
                    </div>
                    <div className="rounded-2xl bg-yellow-400/20 border border-yellow-300/40 p-3.5 text-center">
                      <p className="text-xs text-yellow-200 font-bold">今日賺到星星</p>
                      <p className="text-3xl font-black text-yellow-200 mt-1">+{totalTodayStars} ⭐</p>
                    </div>
                    <div className="rounded-2xl bg-teal-400/20 border border-teal-300/40 p-3.5 text-center">
                      <p className="text-xs text-teal-200 font-bold">練到的英文詞句</p>
                      <p className="text-3xl font-black text-teal-200 mt-1">{uniqueEnglish.length} 個</p>
                    </div>
                  </div>

                  {/* Mom & Dad Ready-to-Read Praise Script */}
                  <div className="rounded-2xl bg-gradient-to-r from-pink-500/25 via-purple-500/25 to-teal-500/25 border-2 border-yellow-200/50 p-4 space-y-2">
                    <h4 className="font-extrabold text-yellow-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" /> 下課後爸媽可以直接對她唸的「具體誇獎腳本」：
                    </h4>
                    {todayRecords.length === 0 ? (
                      <p className="text-sm text-purple-100">
                        今天還沒開始開口練習喔！等她玩完第一輪，這裡會自動生成專屬誇獎話術 💖
                      </p>
                    ) : (
                      <p className="text-sm md:text-base text-white leading-relaxed font-medium">
                        「寶貝！爸爸剛剛看妳的星光戰報嚇一跳耶！妳今天總共勇敢開口講了{' '}
                        <span className="text-yellow-300 font-black">{todayRecords.length} 次</span> 英文，還自己說出了{' '}
                        <span className="text-pink-200 font-black">
                          “{uniqueEnglish.slice(0, 3).join('”、“')}”
                        </span>
                        ！庫洛咪咪跟星光公主都超級佩服妳，下禮拜我們再一起幫賽車解鎖新配件！」
                      </p>
                    )}
                  </div>

                  {/* Transcript Log */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-purple-200 text-sm">今日開口紀錄明細</h4>
                      {records.length > 0 && (
                        <button
                          type="button"
                          onClick={onClearRecords}
                          className="text-xs text-rose-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> 清除紀錄
                        </button>
                      )}
                    </div>

                    {todayRecords.length === 0 ? (
                      <p className="text-center py-6 text-purple-300 text-sm">尚無紀錄</p>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {[...todayRecords].reverse().map((r) => (
                          <div
                            key={r.id}
                            className="rounded-2xl bg-white/8 border border-white/15 p-3 flex flex-col gap-1"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-yellow-200">{r.praiseTitle} (+{r.stars}⭐)</span>
                              <span className="text-purple-300">
                                {new Date(r.timestamp).toLocaleTimeString('zh-TW', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-white">👧 寶貝說：「{r.childSaid}」</p>
                            <p className="text-xs text-teal-200">💡 誇獎建議：{r.parentTipZh}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {tab === 'schedule' && (
                <div className="space-y-3">
                  <p className="text-sm text-purple-200">
                    小三孩子專注力約 15–20 分鐘一個波段，建議週三、週五各 90 分鐘照以下五段節奏進行，中場務必離開螢幕護眼 15 分鐘：
                  </p>
                  {WED_FRI_SESSION_STAGES.map((stage, i) => {
                    const done = completedStageIds.includes(stage.id);
                    return (
                      <div
                        key={stage.id}
                        className={`rounded-2xl p-4 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          done
                            ? 'bg-emerald-500/20 border-emerald-300/50'
                            : 'bg-white/10 border-white/20'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={() => onToggleStage(stage.id)}
                            className="w-5 h-5 mt-1 accent-pink-500 cursor-pointer"
                          />
                          <div>
                            <p className="font-extrabold text-white">
                              {stage.emoji} 階段 {i + 1}：{stage.title}{' '}
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-purple-500/40 text-yellow-200 ml-1">
                                {stage.minutes} 分鐘
                              </span>
                            </p>
                            <p className="text-xs text-purple-200 mt-0.5">{stage.subtitle}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onJumpToMode(stage.recommendedMode);
                          }}
                          className="shrink-0 px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 font-bold text-xs cursor-pointer active:scale-95"
                        >
                          {stage.recommendedMode === 'break' ? '啟動護眼休息畫面 🎨' : '前往此關卡 →'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'settings' && (
                <div className="space-y-4">
                  {/* Connection Status + iPad QR Code */}
                  <div className="rounded-2xl bg-white/10 border border-teal-300/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-2.5 text-sm">
                      <Wifi className="w-5 h-5 text-teal-300 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-bold text-white">
                          連線模式：
                          {serverHealth?.hasServerApiKey
                            ? '✅ Mac 本機伺服器＋Gemini AI 已就緒'
                            : settings.customApiKey.trim()
                            ? '☁️ 雲端永久模式（GitHub Pages 直連 Gemini AI 已就緒！）'
                            : '⚠️ 尚未輸入 Gemini 金鑰（目前為免費離線示範模式）'}
                        </p>
                        {serverHealth?.lanUrl ? (
                          <p className="text-xs text-teal-200">
                            iPad Pro 同 Wi-Fi 連線網址：<span className="font-mono font-bold">{serverHealth.lanUrl}</span>
                          </p>
                        ) : (
                          <p className="text-xs text-teal-200">
                            此網頁為永久雲端版，Mac 關機或帶出門也能玩！只要在下方貼上一次 Gemini API Key（只存在這台 iPad 本機），就會永久記住。
                          </p>
                        )}
                      </div>
                    </div>
                    {serverHealth?.qrDataUrl && (
                      <img
                        src={serverHealth.qrDataUrl}
                        alt="iPad Pro QR Code"
                        className="w-28 h-28 rounded-xl bg-white p-1.5 shrink-0 self-center shadow-lg"
                      />
                    )}
                  </div>

                  {/* Gemini API Key input (always shown when no local server key, or for override) */}
                  {!serverHealth?.hasServerApiKey && (
                    <div className="rounded-2xl bg-purple-900/45 border-2 border-pink-300/45 p-4 space-y-2.5">
                      <label className="flex items-center gap-1.5 text-sm font-extrabold text-yellow-200">
                        <KeyRound className="w-4 h-4" />
                        Gemini API Key（僅安全存在這台 iPad 本機，不會上傳網路）
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="password"
                          value={settings.customApiKey}
                          onChange={(e) => {
                            setKeyTestMsg('');
                            onUpdateSettings({ ...settings, customApiKey: e.target.value, demoMode: false });
                          }}
                          placeholder="貼上 AIza 開頭的 Gemini API Key..."
                          className="flex-1 px-4 py-2.5 rounded-2xl bg-white/10 border border-white/25 text-white font-mono text-sm"
                        />
                        <button
                          type="button"
                          disabled={testingKey}
                          onClick={async () => {
                            setTestingKey(true);
                            setKeyTestMsg('測試連線中…');
                            const res = await testGeminiApiKey(settings.customApiKey);
                            setKeyTestMsg(res.message);
                            setTestingKey(false);
                          }}
                          className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-teal-400 to-indigo-500 font-extrabold text-sm text-white cursor-pointer active:scale-95 disabled:opacity-50 shrink-0"
                        >
                          {testingKey ? '測試中…' : '測試金鑰 ✨'}
                        </button>
                      </div>
                      {keyTestMsg && (
                        <p className="text-xs font-bold text-teal-200">{keyTestMsg}</p>
                      )}
                    </div>
                  )}

                  {/* Child Nickname */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-purple-200 mb-1">
                        女兒的英文暱稱（角色會這樣叫她！）
                      </label>
                      <input
                        type="text"
                        value={settings.childName}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, childName: e.target.value })
                        }
                        placeholder="例如：Mia、Chloe、Little Star"
                        className="w-full px-4 py-2.5 rounded-2xl bg-white/10 border border-white/25 text-white font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-purple-200 mb-1">
                        英文對話難度
                      </label>
                      <select
                        value={settings.level}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            level: Number(e.target.value) as 1 | 2 | 3,
                          })
                        }
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#2a1f5d] border border-white/25 text-white font-bold"
                      >
                        <option value={1}>Level 1：超入門（單字／超短句、二選一提問）</option>
                        <option value={2}>Level 2：初階短句（I want / I like 完整句）</option>
                        <option value={3}>Level 3：自由聊天（開放式趣味對話）</option>
                      </select>
                    </div>
                  </div>

                  {/* Natural Voice Selection (ChatGPT-style warm tutor voices) */}
                  <div>
                    <label className="block text-sm font-bold text-purple-200 mb-1.5">
                      陪聊姊姊的自然真人音色（非卡通機械音）
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {NATURAL_VOICE_OPTIONS.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({ ...settings, voiceName: v.id as LiveVoiceName })
                          }
                          className={`text-left p-3 rounded-2xl border-2 cursor-pointer transition ${
                            (settings.voiceName || 'Sulafat') === v.id
                              ? 'bg-pink-500/35 border-yellow-200 text-white'
                              : 'bg-white/8 border-white/15 text-purple-200 hover:bg-white/15'
                          }`}
                        >
                          <p className="font-extrabold text-sm text-white">{v.label}</p>
                          <p className="text-[11px] text-purple-200 mt-0.5">{v.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Voice Speed */}
                  <div>
                    <label className="block text-sm font-bold text-purple-200 mb-1.5">
                      角色英語語速（初學者推薦「超慢速」或「溫柔慢速」）
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['very_slow', '🐢 超慢速超清晰'],
                          ['slow', '🌸 溫柔慢速（推薦）'],
                          ['normal', '✨ 自然語速'],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onUpdateSettings({ ...settings, voiceSpeed: val })}
                          className={`py-2.5 px-3 rounded-2xl font-bold text-xs md:text-sm border-2 cursor-pointer ${
                            settings.voiceSpeed === val
                              ? 'bg-pink-500/40 border-pink-300 text-white'
                              : 'bg-white/10 border-white/15 text-purple-200'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="space-y-2.5">
                    <label className="flex items-center justify-between p-3.5 rounded-2xl bg-white/10 border border-white/15 cursor-pointer">
                      <div>
                        <p className="font-bold text-sm text-white">顯示中文小提示（繁體中文翻譯）</p>
                        <p className="text-xs text-purple-200">初期建議開啟，降低焦慮；熟悉後可關閉挑戰全英！</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.showZhHints}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, showZhHints: e.target.checked })
                        }
                        className="w-5 h-5 accent-pink-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3.5 rounded-2xl bg-white/10 border border-white/15 cursor-pointer">
                      <div>
                        <p className="font-bold text-sm text-white">使用 Gemini 3.8 超可愛 AI 角色配音</p>
                        <p className="text-xs text-purple-200">關閉時會改用 iPad 內建即時語音（零等待）</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.useGeminiVoice}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, useGeminiVoice: e.target.checked })
                        }
                        className="w-5 h-5 accent-pink-500"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3.5 rounded-2xl bg-white/10 border border-white/15 cursor-pointer">
                      <div>
                        <p className="font-bold text-sm text-white">離線免費示範模式（不呼叫雲端 AI）</p>
                        <p className="text-xs text-purple-200">沒網路或未設定金鑰時仍可玩完整遊戲流程</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.demoMode}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, demoMode: e.target.checked })
                        }
                        className="w-5 h-5 accent-pink-500"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
