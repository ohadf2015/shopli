import type { CSSProperties } from 'react';

const COLORS = ['var(--shopli-orange)', '#FCE7A6', '#B9A7E8', '#8CC4EA', '#8FC27F', '#F2A583'];

// Fixed angles and reaches, so the burst is the same on every device and needs no randomness at render.
const BITS = Array.from({ length: 26 }, (_, i) => {
  const angle = (i / 26) * Math.PI * 2 + (i % 3) * 0.2;
  const reach = 70 + ((i * 37) % 80);
  return { x: Math.cos(angle) * reach * 1.35, y: Math.sin(angle) * reach - 46, r: (i * 83) % 540, c: COLORS[i % COLORS.length], d: (i % 5) * 18, round: i % 4 === 0 };
});

/** One throw of confetti from the middle of its parent. Remount it (new key) to throw again. */
export default function CouponBurst() {
  return (
    <span className="burst" aria-hidden="true">
      {BITS.map((b, i) => (
        <i
          key={i}
          style={{ '--x': `${b.x.toFixed(1)}px`, '--y': `${b.y.toFixed(1)}px`, '--r': `${b.r}deg`, background: b.c, animationDelay: `${b.d}ms`, borderRadius: b.round ? '50%' : 2 } as CSSProperties}
        />
      ))}
    </span>
  );
}
