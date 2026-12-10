import { productImage } from '../lib/img';
import { feedCopy } from '../lib/feed-copy';
import { headlineTitle } from '../lib/titles';
import { tileBg } from '../lib/tile';
import type { HomeCard } from '../lib/home-markdown';

/**
 * A compact row of deals right under the search box, for phones, where the
 * first full product card used to sit about a thousand pixels down. Each deal
 * is a coloured tile with the photo in a white frame, a stamp and one price;
 * the row scrolls sideways inside its own box and hands vertical scrolling to
 * the page. Hidden from the desktop width up, where the hero shows a deal
 * beside the search.
 */

interface Props {
  cards: HomeCard[];
  region: string;
  lang: string;
  sym: string;
  rtl: boolean;
}

const TILE = 132;
const PHOTO = 104;

export default function DealStrip({ cards, region, lang, sym, rtl }: Props) {
  if (cards.length < 3) return null;
  const t = feedCopy(lang);
  return (
    <section aria-label={t.stripLabel} className="deal-strip lg:hidden -mx-4 sm:mx-0 min-w-0" dir={rtl ? 'rtl' : 'ltr'}>
      <ul className="m-0 p-0 list-none flex gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x snap-proximity scroll-px-4 sm:scroll-px-0 px-4 sm:px-0 pt-2 pb-2">
        {cards.slice(0, 8).map((c) => (
          <li key={c.productId} className="shrink-0 snap-start" style={{ width: TILE }}>
            <a
              href={`/${region}/product/${c.productId}`}
              data-rail="home_strip"
              data-pid={c.productId}
              className="flex flex-col h-full rounded-[20px] p-2.5 pt-3"
              style={{ textDecoration: 'none', color: 'var(--shopli-ink)', background: tileBg(c.productId) }}
            >
              <span className="relative block mx-auto" style={{ width: PHOTO, height: PHOTO }}>
                <span className="block w-full h-full overflow-hidden rounded-xl bg-white" style={{ boxShadow: '0 2px 6px rgba(20,20,20,0.08)' }}>
                  {c.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img {...productImage(c.imageUrl, PHOTO)} alt={c.title} className="w-full h-full object-cover" />
                  )}
                </span>
                {c.badge && (
                  <span
                    className={`price-stamp ${c.tone === 'drop' ? 'price-stamp--drop' : 'price-stamp--plain'} absolute -top-2 -start-1 text-[10px] whitespace-nowrap`}
                  >
                    {c.badge}
                  </span>
                )}
              </span>
              <span className="mt-2 text-xs font-semibold leading-snug line-clamp-2">
                {rtl ? c.title : headlineTitle(c.title, 40)}
              </span>
              <span className="price-mono mt-auto pt-1 font-bold text-sm" dir="ltr" style={{ textAlign: rtl ? 'right' : 'left' }}>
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
