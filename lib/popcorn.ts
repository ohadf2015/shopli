import { searchAliExpress, getProductsByIds, withPromotionLinks, type SearchProduct } from './aliexpress';

const PUFF = /פופקורן|נפוח|תופח|מתנפח|מתרחב|popcorn|puffy/i;
const PEN = /עט|טוש|\bpens?\b|marker/i;
const NOT_A_PEN_SET = /גוף|body/i;

export const isPopcornPen = (title: string) => PUFF.test(title) && PEN.test(title) && !NOT_A_PEN_SET.test(title);

/** The most ordered popcorn pen sets right now, priced by the by-id lookup. */
export async function popcornSets(): Promise<SearchProduct[]> {
  const batches = await Promise.all(
    ['popcorn pen', 'puffy popcorn pens'].map((q) => searchAliExpress(q, 'il', 20).catch(() => [] as SearchProduct[]))
  );
  const found = new Map(batches.flat().filter((p) => isPopcornPen(p.title)).map((p) => [p.id, p]));
  // One seller lists the same set twice under one title and photo.
  const byTitle = new Map([...found.values()].sort((a, b) => a.volume - b.volume).map((p) => [p.title, p.id]));
  const ids = [...byTitle.values()].reverse().slice(0, 4);
  if (!ids.length) return [];
  const priced = await getProductsByIds(ids, 'il').catch(() => [] as SearchProduct[]);
  return withPromotionLinks(priced.sort((a, b) => b.volume - a.volume));
}
