import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, Check, Lock, Sparkles } from 'lucide-react';
import type { AppSettings, CharacterId, GarageItem } from '../types';
import { CHARACTERS, GARAGE_ITEMS } from '../data/curriculum';
import { ensureAudioUnlocked, sfx } from '../utils/audio';
import { speakCharacterLine } from '../utils/aiClient';

interface GarageModeProps {
  character: CharacterId;
  settings: AppSettings;
  stars: number;
  ownedIds: string[];
  equippedIds: string[];
  onBuyItem: (item: GarageItem) => void;
  onToggleEquip: (itemId: string) => void;
  onBack: () => void;
}

export const GarageMode: React.FC<GarageModeProps> = ({
  character,
  settings,
  stars,
  ownedIds,
  equippedIds,
  onBuyItem,
  onToggleEquip,
  onBack,
}) => {
  const [banner, setBanner] = useState<string>(
    `歡迎來到星光改裝屋！用妳開口說英文賺到的星星幣，幫賽車和${CHARACTERS[character].name}打扮吧 ✨`
  );

  const equippedItems = GARAGE_ITEMS.filter((it) => equippedIds.includes(it.id));

  const handleBuy = async (item: GarageItem) => {
    await ensureAudioUnlocked();
    if (stars < item.cost) {
      sfx.playPop();
      setBanner(`還差 ${item.cost - stars} 顆星星幣喔！再去甜點屋或賽車講兩句英文就存到了 💪`);
      return;
    }
    onBuyItem(item);
    sfx.playFanfare();
    confetti({
      particleCount: 85,
      spread: 80,
      origin: { y: 0.55 },
      colors: ['#f472b6', '#c084fc', '#fde047', '#5eead4'],
    });
    setBanner(`🎉 太棒了！解鎖「${item.name}」（${item.englishName}）！快點它戴上看看！`);
    speakCharacterLine(
      `Wow!! You unlocked ${item.englishName}! That looks so cute and sparkly!`,
      character,
      settings
    );
  };

  return (
    <div className="relative z-10 max-w-6xl mx-auto px-4 pb-8 pt-3 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 font-bold active:scale-95 transition cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          回星光基地
        </button>

        <div className="px-5 py-2 rounded-full bg-gradient-to-r from-yellow-400/30 to-pink-500/30 border-2 border-yellow-300/60 font-black text-yellow-200 text-lg shadow-lg">
          ⭐ 擁有星星幣：{stars}
        </div>
      </div>

      {/* Showcase Card */}
      <div className="glass-panel rounded-3xl p-5 flex flex-col md:flex-row items-center gap-6">
        <div className="relative shrink-0">
          <img
            src="./art/starlight-kart.jpg"
            alt="My Starlight Kart"
            className="w-44 h-44 md:w-52 md:h-52 rounded-3xl object-cover border-4 border-purple-200/80 shadow-2xl animate-float"
          />
          {equippedItems.map((it, idx) => (
            <span
              key={it.id}
              className="absolute text-3xl md:text-4xl drop-shadow-lg animate-bounce"
              style={{
                top: idx % 2 === 0 ? '-12px' : undefined,
                bottom: idx % 2 === 1 ? '-12px' : undefined,
                left: `${(idx * 24) % 78}%`,
              }}
              title={it.name}
            >
              {it.emoji}
            </span>
          ))}
        </div>

        <div className="flex-1 text-center md:text-left space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-pink-500/30 border border-pink-300/50 text-pink-100 font-bold text-sm">
            <Sparkles className="w-4 h-4" /> 專屬夢幻星光車庫
          </div>
          <h2 className="text-2xl md:text-3xl font-black text-white">
            {settings.childName || 'Little Star'} 的星光賽車＆配件收藏
          </h2>
          <p className="text-purple-100 font-bold text-base bg-white/10 rounded-2xl px-4 py-2.5 border border-white/20">
            {banner}
          </p>
          <p className="text-xs text-teal-200 font-bold">
            已裝備 {equippedIds.length} 個酷萌配件（裝備後會跟著妳一起去甜點屋和賽車場喔！）
          </p>
        </div>
      </div>

      {/* Shop Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {GARAGE_ITEMS.map((item) => {
          const owned = ownedIds.includes(item.id);
          const equipped = equippedIds.includes(item.id);
          const canAfford = stars >= item.cost;

          return (
            <div
              key={item.id}
              className={`rounded-3xl p-4 border-2 flex flex-col justify-between gap-3 transition ${
                equipped
                  ? 'bg-gradient-to-br from-purple-500/45 to-pink-500/45 border-yellow-300 shadow-xl'
                  : owned
                  ? 'bg-white/15 border-teal-300/50'
                  : 'glass-panel border-white/20'
              }`}
            >
              <div className="text-center">
                <div className="text-5xl mb-2 drop-shadow">{item.emoji}</div>
                <h3 className="font-extrabold text-base text-white">{item.name}</h3>
                <p className="text-xs font-bold text-pink-200">{item.englishName}</p>
                <p className="text-xs text-purple-200/90 mt-1 leading-snug">{item.description}</p>
              </div>

              {owned ? (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playPop();
                    onToggleEquip(item.id);
                  }}
                  className={`w-full py-2.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition ${
                    equipped
                      ? 'bg-yellow-300 text-purple-950 shadow'
                      : 'bg-teal-400/80 hover:bg-teal-400 text-slate-950'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  {equipped ? '已裝備中 ✨' : '點我裝備'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleBuy(item)}
                  className={`w-full py-2.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition ${
                    canAfford
                      ? 'bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-400 hover:to-purple-400 text-white shadow-lg'
                      : 'bg-white/10 text-white/60 border border-white/15'
                  }`}
                >
                  {canAfford ? '⭐' : <Lock className="w-4 h-4" />}
                  {item.cost} 星星幣解鎖
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
