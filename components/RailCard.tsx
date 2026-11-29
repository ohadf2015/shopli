import { productImage } from '../lib/img';
import type { HomeCard } from '../lib/home-markdown';

export type RailCardItem = Omit<HomeCard, 'badge' | 'tone'> & { badge?: string; tone?: HomeCard['tone'] };

interface Props {
  c: RailCardItem;
  region: string;
  sym: string;
  rtl: boolean;
  rail: string;
  lead?: boolean;
  onClick?: () => void;
  hideLabel?: string;
  onHide?: () => void;
}

export default function RailCard({ c, region, sym, rtl, rail, lead = false, onClick, hideLabel, onHide }: Props) {
  const card = (
    <a
      href={`/${region}/product/${c.productId}`}
      className="product-card group flex flex-col h-full"
      style={{ textDecoration: 'none', color: 'var(--shopli-ink)' }}
      data-rail={rail}
      data-pid={c.productId}
      data-cat={(c.category || '').slice(0, 80)}
      data-price={c.price}
      data-drop={c.dropPct || 0}
      onClick={onClick}
    >
      <div
        className="relative aspect-square overflow-hidden"
        style={{ background: '#F1ECE4', borderBottom: '2.5px solid var(--shopli-ink)' }}
      >
        {c.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            {...productImage(c.imageUrl, 320, '(max-width: 640px) calc(50vw - 22px), (max-width: 1024px) 33vw, 260px')}
            alt={c.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            loading={lead ? 'eager' : 'lazy'}
            fetchpriority={lead ? 'high' : 'auto'}
          />
        )}
        {c.badge && (
          <span
            className="absolute top-2 start-2 text-xs font-bold px-2 py-0.5 rounded-full"
            style={{ background: c.tone === 'drop' ? '#B8F2C9' : '#FFE08A', border: '2px solid var(--shopli-ink)' }}
          >
            {c.badge}
          </span>
        )}
      </div>
      <div className="p-3 flex flex-col gap-1 flex-1">
        <span className="text-sm leading-snug line-clamp-2">{c.title}</span>
        <span className="font-extrabold text-lg tabular-nums" dir="ltr" style={{ textAlign: rtl ? 'right' : 'left' }}>
          {sym}
          {c.price.toFixed(2)}
        </span>
        {(c.stars > 0 || c.why) && (
          <span className="text-xs mt-auto" style={{ color: '#5C554C' }}>
            {c.stars > 0 ? `★ ${c.stars.toFixed(1)} · ` : ''}
            {c.why}
          </span>
        )}
      </div>
    </a>
  );
  if (!onHide) return card;
  return (
    <div className="relative">
      {card}
      <button
        type="button"
        onClick={onHide}
        aria-label={hideLabel}
        title={hideLabel}
        className="absolute top-2 end-2 w-8 h-8 rounded-full bg-white text-base leading-none flex items-center justify-center"
        style={{ border: '2px solid var(--shopli-ink)', color: 'var(--shopli-ink)' }}
      >
        ×
      </button>
    </div>
  );
}
