import React from 'react';
import { Volume2 } from 'lucide-react';
import type { CharacterEmotion, CharacterId } from '../types';
import { CHARACTERS } from '../data/curriculum';

interface CharacterStageProps {
  character: CharacterId;
  emotion: CharacterEmotion;
  isSpeaking: boolean;
  praiseBadge?: string;
  speechEnglish: string;
  speechZh?: string;
  showZh: boolean;
  onReplayAudio: () => void;
  equippedEmojis?: string[];
}

const EMOTION_EMOJI: Record<CharacterEmotion, string> = {
  cheering: '🎉',
  excited: '🤩',
  amazed: '✨',
  loving: '💖',
  giggling: '😆',
};

export const CharacterStage: React.FC<CharacterStageProps> = ({
  character,
  emotion,
  isSpeaking,
  praiseBadge,
  speechEnglish,
  speechZh,
  showZh,
  onReplayAudio,
  equippedEmojis = [],
}) => {
  const info = CHARACTERS[character];

  return (
    <div className="flex flex-col md:flex-row items-center gap-4 md:gap-5 w-full">
      {/* Character Portrait with animated glow + equipped stickers */}
      <div className="relative shrink-0">
        <div
          className={`relative w-32 h-32 md:w-40 md:h-40 rounded-full p-1.5 bg-gradient-to-tr ${info.accentFrom} ${info.accentTo} shadow-2xl transition-transform duration-300 ${
            isSpeaking ? 'animate-joy scale-105' : 'animate-float'
          }`}
        >
          <img
            src={info.avatar}
            alt={info.name}
            className="w-full h-full object-cover rounded-full border-4 border-white/90"
          />
          <span className="absolute -top-2 -right-2 text-3xl drop-shadow-lg animate-bounce">
            {EMOTION_EMOJI[emotion]}
          </span>
          {equippedEmojis.slice(0, 3).map((em, i) => (
            <span
              key={`${em}-${i}`}
              className="absolute text-2xl drop-shadow-md"
              style={{
                bottom: i === 0 ? '-6px' : i === 1 ? '18px' : '-8px',
                left: i === 0 ? '-6px' : i === 1 ? '-14px' : undefined,
                right: i === 2 ? '-4px' : undefined,
              }}
            >
              {em}
            </span>
          ))}
        </div>
        <div className="text-center mt-1.5">
          <span className="inline-block px-3 py-0.5 rounded-full text-xs md:text-sm font-bold bg-white/15 border border-white/30 text-white shadow">
            {info.name} · {info.englishName}
          </span>
        </div>
      </div>

      {/* Speech Bubble */}
      <div className="flex-1 w-full">
        {praiseBadge && (
          <div className="inline-flex items-center gap-1.5 mb-2 px-4 py-1 rounded-full bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-300 text-purple-950 font-extrabold text-sm md:text-base shadow-lg animate-pop-in">
            <span>{praiseBadge}</span>
          </div>
        )}
        <div className="glass-card-light text-slate-900 rounded-3xl p-4 md:p-5 shadow-2xl border-4 border-purple-200/90 relative">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xl md:text-2xl font-bold leading-snug text-purple-950 tracking-wide">
                {speechEnglish}
              </p>
              {showZh && speechZh && (
                <p className="text-sm md:text-base font-medium text-purple-700/90">
                  💬 {speechZh}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onReplayAudio}
              className="shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition cursor-pointer"
              title="再聽一次"
              aria-label="再聽一次"
            >
              <Volume2 className={`w-6 h-6 md:w-7 md:h-7 ${isSpeaking ? 'animate-pulse' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
