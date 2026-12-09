import { productImage } from '../lib/img';
import Icon from './icons';
import type { HomeCard } from '../lib/home-markdown';
import { railBuyHref } from '../lib/out-link';
import { buyCopy } from '../lib/buy-copy';
import { getRegion } from '../lib/regions';

export type RailCardItem = Omit<HomeCard, 'badge' | 'tone'> & {
  badge?: string;
  tone?: HomeCard['tone'];
  /** One small line under the price; only set from recorded readings. */
  note?: string;
};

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
  /** Show a direct "View deal" button that leaves through /api/go (credited to us). */
  buy?: boolean;
}

export default function RailCard({ c, region, sym, rtl, rail, lead = false, onClick, hideLabel, onHide, buy = false }: Props) {
  const link = (
    <a
      href={`/${region}/product/${c.productId}`}
      className={`product-card group flex flex-col ${buy ? 'flex-1' : 'h-full'}`}
      style={{ textDecoration: 'none', color: 'var(--shopli-ink)' }}
      data-rail={rail}
      data-pid={c.productId}
      onClick={onClick}
    >
      <div
        className="relative aspect-square overflow-hidden"
        style={{ background: '#F6F1EA' }}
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
            className="absolute top-2 start-2 text-xs font-bold px-2 py-1 rounded-full tabular-nums"
            style={
              c.tone === 'drop'
                ? { background: 'var(--shopli-drop-bg)', color: 'var(--shopli-drop)' }
                : { background: '#FFF1C7', color: '#6B4200' }
            }
          >
            {c.badge}
          </span>
        )}
      </div>
      <div className="p-3 sm:p-4 flex flex-col gap-1.5 flex-1">
        <span className="text-sm leading-snug line-clamp-2">{c.title}</span>
        <span className="flex items-baseline gap-2 flex-wrap" dir="ltr" style={{ justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
          <span className="font-extrabold text-lg tabular-nums" style={{ color: c.tone === 'drop' && c.usual ? 'var(--shopli-drop)' : 'var(--shopli-ink)' }}>
            {sym}
            {c.price.toFixed(2)}
          </span>
          {c.tone === 'drop' && c.usual ? (
            <s className="text-sm tabular-nums" style={{ color: 'var(--shopli-warm-gray)' }}>
              {sym}
              {c.usual.toFixed(2)}
            </s>
          ) : null}
        </span>
        {c.note && (
          <span className="text-xs font-semibold" style={{ color: 'var(--shopli-drop)' }}>
            {c.note}
          </span>
        )}
        {(c.stars > 0 || c.why) && (
          <span className="text-xs mt-auto" style={{ color: 'var(--shopli-warm-gray)' }}>
            {c.stars > 0 ? `★ ${c.stars.toFixed(1)}` : ''}
            {c.tone === 'drop' && c.usual ? '' : `${c.stars > 0 && c.why ? ' · ' : ''}${c.why}`}
          </span>
        )}
      </div>
    </a>
  );
  const card = buy ? (
    <div
      className="flex flex-col h-full"
      data-product-id={c.productId}
      data-product-title={c.title}
      data-price={c.price}
      data-region={region}
    >
      {link}
      <a
        href={railBuyHref(c.productId, region)}
        target="_blank"
        rel="nofollow sponsored noopener"
        data-cta={`${rail}_buy`}
        data-rail={rail}
        data-pid={c.productId}
        className="btn-primary mt-2 h-10 px-3 text-sm whitespace-nowrap"
        style={{ textDecoration: 'none' }}
      >
        {buyCopy(getRegion(region).lang).ctaShort}
        <Icon name="external" size={16} rtl={rtl} />
      </a>
    </div>
  ) : link;
  if (!onHide) return card;
  return (
    <div className="relative h-full">
      {card}
      <button
        type="button"
        onClick={onHide}
        aria-label={hideLabel}
        title={hideLabel}
        className="absolute top-2 end-2 w-8 h-8 rounded-full bg-white text-base leading-none flex items-center justify-center"
        style={{ border: '1px solid var(--shopli-line-strong)', color: 'var(--shopli-ink)', boxShadow: 'var(--shopli-shadow)' }}
      >
        ×
      </button>
    </div>
  );
}
