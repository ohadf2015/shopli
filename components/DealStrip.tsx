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
/** Two lines of the tile's small type hold about this many characters. */
const TITLE_MAX = 42;

/**
 * A pack count written as "3-12 Pcs/Set" or "2Pcs/Sets" in front of the name.
 * The shared headline cleanup drops "3PCS" but stops at the slash in "Pcs/Set",
 * which then takes the room the product name needs.
 */
const PACK_SET_PREFIX = /^\s*\d+(?:\s*[-\/x]\s*\d+)?\s*(?:pcs|pieces|pc)\s*\/\s*sets?\b[\s,.:;-]*/i;

export function stripTitle(title: string): string {
  const stripped = title.replace(PACK_SET_PREFIX, '');
  return headlineTitle(stripped.length >= 8 ? stripped : title, TITLE_MAX);
}

/** The usual price to cross out beside the current one: only a recorded usual price above a real drop. */
export function usualFor(c: Pick<HomeCard, 'tone' | 'usual' | 'price'>): number | null {
  return c.tone === 'drop' && typeof c.usual === 'number' && c.usual > c.price ? c.usual : null;
}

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
              className="flex flex-col h-full rounded-xl p-2.5 pt-3"
              style={{ textDecoration: 'none', color: 'var(--shopli-ink)', background: tileBg(c.productId) }}
            >
              <span className="relative block mx-auto" style={{ width: PHOTO, height: PHOTO }}>
                <span className="block w-full h-full overflow-hidden rounded-lg bg-white" style={{ boxShadow: '0 1px 3px rgba(20,20,20,0.08)' }}>
                  {c.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img {...productImage(c.imageUrl, PHOTO)} alt={c.title} className="w-full h-full object-cover" />
                  )}
                </span>
                {c.badge && c.tone === 'drop' && (
                  <span
                    className="price-stamp price-stamp--drop absolute -top-2 -start-1 text-[10px] whitespace-nowrap"
                  >
                    {c.badge}
                  </span>
                )}
              </span>
              <span className="mt-2 text-xs font-semibold leading-snug line-clamp-2">
                {rtl ? c.title : stripTitle(c.title)}
              </span>
              <span className="mt-auto pt-1 flex flex-wrap items-baseline gap-x-1.5" dir="ltr" style={{ justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
                <span className="font-extrabold text-[15px] tabular-nums">
                  {sym}
                  {c.price.toFixed(2)}
                </span>
                {usualFor(c) !== null && (
                  <s className="text-xs tabular-nums" style={{ color: 'var(--shopli-warm-gray)' }}>
                    {sym}
                    {usualFor(c)!.toFixed(2)}
                  </s>
                )}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
