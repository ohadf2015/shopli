import { hebrewLines, ogReadable } from '../lib/og-rtl';

/** The bag mark on its orange tile, as in public/apple-touch-icon.svg, for the drawn share cards. */
export function OgMark({ size, opacity = 1 }: { size: number; opacity?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 180 180" style={{ opacity }}>
      <rect width="180" height="180" rx="40" fill="#F97316" />
      <path d="M50 67h80l-11 68H61L50 67z" fill="white" opacity="0.92" />
      <path d="M62 67c0-17 9-28 28-28s28 11 28 28" stroke="white" strokeWidth="10" fill="none" />
      <circle cx="90" cy="96" r="18" fill="#F97316" />
    </svg>
  );
}

export function OgBrand({ size, fontSize, gap, rtl }: { size: number; fontSize: number; gap: number; rtl?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap }}>
      <OgMark size={size} />
      <div style={{ fontSize, fontWeight: 800, color: '#141414', letterSpacing: -0.5 }}>Shopli</div>
    </div>
  );
}

/** Card text that reads correctly in Hebrew; other languages are left to the renderer. */
export function OgText({ text: raw, rtl, maxChars = 200 }: { text: string; rtl: boolean; maxChars?: number }) {
  const text = ogReadable(raw, rtl);
  if (!rtl) return <span>{text}</span>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      {hebrewLines(text, maxChars).map((line, i) => (
        <span key={i} style={{ whiteSpace: 'nowrap' }}>{line}</span>
      ))}
    </div>
  );
}

/** The renderer's font has no shekel sign, so it is drawn. */
export function OgPrice({ symbol, amount, size, color, struck }: { symbol: string; amount: string; size: number; color: string; struck?: boolean }) {
  if (symbol !== '₪') return <span>{symbol}{amount}</span>;
  const h = Math.round(size * 0.72);
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      <svg width={h} height={h} viewBox="0 0 24 24" style={{ marginRight: Math.round(size * 0.1) }}>
        <path d="M3 22V3h8a5 5 0 0 1 5 5v7" stroke={color} strokeWidth="2.4" fill="none" />
        <path d="M8.5 9v12H16a5 5 0 0 0 5-5V2" stroke={color} strokeWidth="2.4" fill="none" />
        {struck && <path d="M0 13h24" stroke={color} strokeWidth="2" fill="none" />}
      </svg>
      <span>{amount}</span>
    </div>
  );
}
