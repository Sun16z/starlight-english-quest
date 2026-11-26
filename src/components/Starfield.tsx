import React from 'react';

const STARS = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${(i * 37 + 11) % 96}%`,
  top: `${(i * 53 + 7) % 92}%`,
  size: (i % 3) * 3 + 5,
  delay: `${(i % 7) * 0.45}s`,
  color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#f472b6' : '#5eead4',
}));

export const Starfield: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 20%, rgba(168, 85, 247, 0.32), transparent 46%), radial-gradient(circle at 82% 18%, rgba(45, 212, 191, 0.25), transparent 45%), radial-gradient(circle at 50% 88%, rgba(244, 114, 182, 0.24), transparent 50%), linear-gradient(160deg, #160f36 0%, #241654 52%, #1a1140 100%)',
        }}
      />
      {STARS.map((s) => (
        <span
          key={s.id}
          className="absolute animate-twinkle select-none"
          style={{
            left: s.left,
            top: s.top,
            fontSize: `${s.size + 6}px`,
            animationDelay: s.delay,
            color: s.color,
            filter: `drop-shadow(0 0 6px ${s.color})`,
          }}
        >
          ✦
        </span>
      ))}
    </div>
  );
};
