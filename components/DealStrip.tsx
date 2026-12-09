import { productImage } from '../lib/img';
import { feedCopy } from '../lib/feed-copy';
import type { HomeCard } from '../lib/home-markdown';

/**
 * A compact row of deals right under the search box, for phones, where the
 * first full product card used to sit about a thousand pixels down. Small
 * square photos and one price each; it scrolls sideways inside its own box and
 * hands vertical scrolling to the page. Hidden from the desktop width up, where
 * the hero video already shows a deal beside the search.
 */

interface Props {
  cards: HomeCard[];
  region: string;
  lang: string;
  sym: string;
  rtl: boolean;
}

const TILE = 112;

export default function DealStrip({ cards, region, lang, sym, rtl }: Props) {
  if (cards.length < 3) return null;
  const t = feedCopy(lang);
  return (
    <section aria-label={t.stripLabel} className="deal-strip lg:hidden -mx-4 sm:mx-0 min-w-0" dir={rtl ? 'rtl' : 'ltr'}>
      <ul
        className="m-0 p-0 list-none flex gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-proximity px-4 sm:px-0 pb-1"
        style={{ height: TILE + 66 }}
      >
        {cards.slice(0, 8).map((c) => (
          <li key={c.productId} className="shrink-0 snap-start" style={{ width: TILE }}>
            <a
              href={`/${region}/product/${c.productId}`}
              data-rail="home_strip"
              data-pid={c.productId}
              className="flex flex-col gap-1.5"
              style={{ textDecoration: 'none', color: 'var(--shopli-ink)' }}
            >
              <span className="relative block overflow-hidden rounded-xl" style={{ width: TILE, height: TILE, background: '#F6F1EA' }}>
                {c.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img {...productImage(c.imageUrl, TILE)} alt={c.title} className="w-full h-full object-cover" />
                )}
                {c.badge && (
                  <span
                    className="absolute top-1 start-1 text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums"
                    style={c.tone === 'drop' ? { background: 'var(--shopli-drop-bg)', color: 'var(--shopli-drop)' } : { background: '#FFF1C7', color: '#6B4200' }}
                  >
                    {c.badge}
                  </span>
                )}
              </span>
              <span className="text-xs leading-snug line-clamp-2">{c.title}</span>
              <span className="font-extrabold text-sm tabular-nums" dir="ltr" style={{ textAlign: rtl ? 'right' : 'left' }}>
                {sym}
                {c.price.toFixed(2)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
