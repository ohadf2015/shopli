import { useState } from 'react';
import Icon, { type IconName } from './icons';
import { CHART_COPY, nearestPoint, priceChart, type ChartPoint, type ChartReading } from '../lib/price-chart';

const line = (pts: ChartPoint[]) => pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');

interface Props {
  readings: ChartReading[];
  /** The usual price, once there are enough readings to say. */
  usual: number | null;
  today: string;
  money: (n: number) => string;
  lang: string;
  rtl: boolean;
}

/** Prices we recorded, day by day. Drag, hover or use the arrow keys to read any day. */
export default function PriceChart({ readings, usual, today, money, lang, rtl }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const shape = priceChart(readings, usual, rtl);
  if (!shape) return null;
  const { points, runs, gaps, low, high, usualY } = shape;
  const t = CHART_COPY[lang] || CHART_COPY.en;
  const locale = lang === 'he' ? 'he-IL' : lang === 'en' ? 'en-GB' : lang;
  const date = (d: string) => (d === today ? t.today : new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }));
  const last = points.length - 1;
  const pick = Math.min(picked ?? last, last);
  const at = points[pick];
  const follow = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setPicked(nearestPoint(points, ((e.clientX - box.left) / box.width) * 100));
  };
  const moved = high.price > low.price;
  const figures: Array<{ icon: IconName; label: string; price: number; day?: string }> = [
    { icon: 'trending-down', label: t.lowest, price: low.price, day: low.day },
    ...(usual ? [{ icon: 'clock' as const, label: t.usual, price: usual }] : []),
    { icon: 'trending-up', label: t.highest, price: high.price, day: high.day },
  ];
  const dot = (p: ChartPoint, color: string, size: number) => (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute rounded-full"
      style={{ left: `${p.x}%`, top: `${p.y}%`, width: size, height: size, margin: -size / 2, background: color, boxShadow: '0 0 0 2px #fff' }}
    />
  );

  return (
    <figure className="m-0 flex flex-col gap-2" data-price-chart>
      <figcaption className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-bold">{t.title}</span>
        <span className="tabular-nums" style={{ color: 'var(--shopli-warm-gray)' }}>
          {date(at.day)} <strong className="price-mono" dir="ltr" style={{ color: 'var(--shopli-ink)' }}>{money(at.price)}</strong>
        </span>
      </figcaption>
      <div
        className={`relative rounded-lg ${moved ? 'h-36' : 'h-16'} focus-within:outline focus-within:outline-2 focus-within:outline-offset-4`}
        style={{ touchAction: 'pan-y', outlineColor: 'var(--shopli-orange-text)' }}
        onPointerMove={follow}
        onPointerDown={follow}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setPicked(null)}
        onPointerCancel={() => setPicked(null)}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          {runs.filter((r) => r.length > 1).map((r) => (
            <polygon key={r[0].day} points={`${r[0].x},100 ${line(r)} ${r[r.length - 1].x},100`} fill="var(--shopli-cream)" />
          ))}
          <line x1="0" x2="100" y1="100" y2="100" stroke="var(--shopli-line-strong)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {usualY != null && moved && (
            <line x1="0" x2="100" y1={usualY} y2={usualY} stroke="var(--shopli-warm-gray)" strokeWidth="1" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          )}
          {gaps.map(([a, b]) => (
            <polyline key={a.day} points={line([a, b])} fill="none" stroke="var(--shopli-warm-gray)" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
          ))}
          {runs.filter((r) => r.length > 1).map((r) => (
            <polyline key={r[0].day} points={line(r)} fill="none" stroke="var(--shopli-ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          ))}
          {picked != null && <line x1={at.x} x2={at.x} y1="0" y2="100" stroke="var(--shopli-ink)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
        </svg>
        {runs.filter((r) => r.length === 1).map(([p]) => <span key={p.day}>{dot(p, 'var(--shopli-ink)', 6)}</span>)}
        {moved && dot(low, 'var(--shopli-drop)', 10)}
        {dot(at, 'var(--shopli-ink)', 10)}
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={pick}
          dir={rtl ? 'rtl' : 'ltr'}
          onChange={(e) => setPicked(Number(e.target.value))}
          onBlur={() => setPicked(null)}
          aria-label={t.slide}
          aria-valuetext={`${date(at.day)}, ${money(at.price)}`}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
      </div>
      <div className="flex justify-between text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
        <span>{date(points[0].day)}</span>
        {gaps.length > 0 && <span>{t.gap}</span>}
        <span>{date(points[last].day)}</span>
      </div>
      {moved && (
        <dl className="m-0 grid gap-2 pt-1" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(6rem, 1fr))' }}>
          {figures.map((f) => (
            <div key={f.label} className="flex flex-col gap-0.5 rounded-lg px-2.5 py-2" style={{ background: 'var(--shopli-cream)' }}>
              <dt className="flex items-center gap-1 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>
                <Icon name={f.icon} size={14} />
                {f.label}
              </dt>
              <dd className="price-mono m-0 text-sm font-bold" dir="ltr" style={{ textAlign: rtl ? 'right' : 'left', color: f.icon === 'trending-down' ? 'var(--shopli-drop)' : 'var(--shopli-ink)' }}>
                {money(f.price)}
              </dd>
              {f.day && <dd className="m-0 text-xs" style={{ color: 'var(--shopli-warm-gray)' }}>{date(f.day)}</dd>}
            </div>
          ))}
        </dl>
      )}
    </figure>
  );
}
