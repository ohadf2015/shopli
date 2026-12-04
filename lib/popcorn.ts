import { searchAliExpress, getProductsByIds, withPromotionLinks, type SearchProduct } from './aliexpress';

const PUFF = /פופקורן|נפוח|תופח|מתנפח|מתרחב|popcorn|puffy/i;
const PEN = /עט|טוש|\bpens?\b|marker/i;
const NOT_A_PEN_SET = /גוף|body/i;

export const isPopcornPen = (title: string) => PUFF.test(title) && PEN.test(title) && !NOT_A_PEN_SET.test(title);

/** The four most ordered sets, one per title, without prices far above the rest. */
export function pickSets<T extends { title: string; price: number; volume: number }>(found: T[]): T[] {
  const prices = found.map((p) => p.price).sort((a, b) => a - b);
  const cap = 2 * prices[Math.floor(prices.length / 2)];
  const byTitle = new Map<string, T>();
  // One seller lists the same set twice under one title and photo.
  for (const p of [...found].sort((a, b) => b.volume - a.volume)) {
    if (p.price <= cap && !byTitle.has(p.title)) byTitle.set(p.title, p);
  }
  return [...byTitle.values()].slice(0, 4);
}

/** The most ordered popcorn pen sets right now, priced by the by-id lookup. */
export async function popcornSets(): Promise<SearchProduct[]> {
  const batches = await Promise.all(
    ['popcorn pen', 'puffy popcorn pens'].map((q) => searchAliExpress(q, 'il', 20).catch(() => [] as SearchProduct[]))
  );
  const found = new Map(batches.flat().filter((p) => isPopcornPen(p.title)).map((p) => [p.id, p]));
  const ids = pickSets([...found.values()]).map((p) => p.id);
  if (!ids.length) return [];
  const priced = await getProductsByIds(ids, 'il').catch(() => [] as SearchProduct[]);
  // Again on the by-id prices, which are the ones the cards show.
  return withPromotionLinks(pickSets(priced));
}
