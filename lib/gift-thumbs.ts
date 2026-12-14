import { GIFT_THEMES, priceCapFor, withinCap, type GiftTheme } from './gifts';
import { inCategory, slotMatches } from './slot-match';

/**
 * A few product pictures for each theme card on the gifts hub, so the cards
 * look like the products behind them. They come from the cached recommendation
 * catalogue (our own feed_products and product_copies), never a live AliExpress
 * search, and use the same slot words, departments and price cap as the theme
 * page, so a picture on the card is a product the theme page would accept.
 */

export interface ThumbSource {
  product_id: string;
  title: string;
  image_url: string;
  volume: number;
  price: number;
  category_path?: string;
}

export const GIFT_THUMBS_PER_THEME = 4;
export const GIFT_THUMBS_MIN = 2;
/** Matching runs on the request thread, so it reads only the most-ordered products of a catalogue that holds up to 9,400. */
export const GIFT_THUMBS_POOL = 3000;

const byCatalogue = new WeakMap<ThumbSource[], Record<string, string[]>>();

/** Thumbs for one loaded catalogue, matched once: the rows stay the same array until the hourly refresh. */
export function catalogueThumbs(rows: ThumbSource[] | null | undefined, region: string): Record<string, string[]> {
  if (!rows?.length) return {};
  let thumbs = byCatalogue.get(rows);
  if (!thumbs) byCatalogue.set(rows, (thumbs = giftThumbs(rows, region)));
  return thumbs;
}

/** Most-ordered first; one product shows on one card only; a theme with fewer than two pictures gets none. */
export function giftThumbs(rows: ThumbSource[] | null | undefined, region: string, perTheme = GIFT_THUMBS_PER_THEME): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!rows?.length) return out;
  const pool = rows.filter((r) => r.title && r.image_url).sort((a, b) => (b.volume || 0) - (a.volume || 0)).slice(0, GIFT_THUMBS_POOL);
  const used = new Set<string>();
  for (const theme of GIFT_THEMES as GiftTheme[]) {
    const cap = priceCapFor(theme, region);
    const images: string[] = [];
    for (const r of pool) {
      if (used.has(r.product_id)) continue;
      const fits = theme.slots.some((s) => slotMatches(r.title, s) && inCategory(r.category_path, s.cats));
      if (!fits || !withinCap([r], cap).length) continue;
      used.add(r.product_id);
      images.push(r.image_url);
      if (images.length >= perTheme) break;
    }
    if (images.length >= GIFT_THUMBS_MIN) out[theme.slug] = images;
  }
  return out;
}
