import React from 'react';
import { Mic, Square, Sparkles } from 'lucide-react';

interface MicButtonProps {
  isRecording: boolean;
  isThinking: boolean;
  volume: number;
  onToggle: () => void;
  labelIdle?: string;
  labelRecording?: string;
  size?: 'lg' | 'md';
}

export const MicButton: React.FC<MicButtonProps> = ({
  isRecording,
  isThinking,
  volume,
  onToggle,
  labelIdle = '點一下開口說英文！',
  labelRecording = '正在聽妳說喔… 講完再點一下送出 ✨',
  size = 'lg',
}) => {
  const dim = size === 'lg' ? 'w-24 h-24 md:w-28 md:h-28' : 'w-20 h-20';
  const scale = isRecording ? 1 + Math.min(0.28, volume * 0.35) : 1;

  return (
    <div className="flex flex-col items-center gap-2.5 select-none">
      <div className="relative flex items-center justify-center">
        {isRecording && (
          <>
            <span className="absolute inset-0 rounded-full bg-pink-400/50 animate-pulse-ring" />
            <span
              className="absolute rounded-full bg-gradient-to-r from-pink-400 via-purple-400 to-teal-300 opacity-45 blur-md transition-transform duration-75"
              style={{
                width: '126%',
                height: '126%',
                transform: `scale(${scale})`,
              }}
            />
          </>
        )}

        <button
          type="button"
          disabled={isThinking}
          onClick={onToggle}
          className={`${dim} relative z-10 rounded-full flex items-center justify-center shadow-2xl border-4 transition-all duration-200 active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
            isRecording
              ? 'bg-gradient-to-br from-rose-500 via-pink-500 to-fuchsia-600 border-yellow-200 shadow-pink-500/50'
              : isThinking
              ? 'bg-gradient-to-br from-indigo-500 to-purple-600 border-purple-200'
              : 'bg-gradient-to-br from-fuchsia-500 via-purple-500 to-teal-400 border-white/80 hover:scale-105 shadow-purple-500/50'
          }`}
          aria-label={isRecording ? '停止錄音並送出' : '開始錄音說英文'}
        >
          {isThinking ? (
            <Sparkles className="w-10 h-10 text-yellow-200 animate-spin" />
          ) : isRecording ? (
            <Square className="w-9 h-9 text-white fill-white rounded-sm" />
          ) : (
            <Mic className="w-11 h-11 text-white drop-shadow" />
          )}
        </button>
      </div>

      {/* Volume sparkle bar when recording */}
      {isRecording ? (
        <div className="flex items-center gap-1.5 h-5">
          {[0.25, 0.55, 0.9, 1, 0.85, 0.5, 0.25].map((mult, idx) => (
            <div
              key={idx}
              className="w-2 rounded-full bg-gradient-to-t from-pink-400 to-yellow-200 transition-all duration-75"
              style={{
                height: `${Math.max(6, Math.round(6 + volume * 22 * mult))}px`,
              }}
            />
          ))}
        </div>
      ) : null}

      <p
        className={`text-sm md:text-base font-bold px-4 py-1 rounded-full border ${
          isRecording
            ? 'bg-pink-500/35 border-pink-200 text-yellow-100 animate-pulse'
            : isThinking
            ? 'bg-purple-500/35 border-purple-200 text-purple-100'
            : 'bg-white/15 border-white/25 text-white/95'
        }`}
      >
        {isThinking ? '✨ 正在施展魔法聽妳的聲音…' : isRecording ? labelRecording : labelIdle}
      </p>
    </div>
  );
};
