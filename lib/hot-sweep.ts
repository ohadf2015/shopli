/**
 * Which extra AliExpress lists the daily hot-products read covers, beyond the
 * country-wide hot list: the long-running featured promo pools, and the hot
 * list inside the categories those pools are busiest in. Pure, so the rotation
 * can be tested.
 */

/** Fixed featured-promo pools AliExpress documents as long-running for affiliates. */
export const FEATURED_POOLS = ['Hot Product', 'Best Seller', 'weeklydeals', 'New Arrival'];

/** Categories swept per region per day. Each is one more hot-products call. */
export const CATEGORIES_PER_DAY = 4;

/**
 * Second-level categories ranked by how many featured listings sit in them,
 * then a window of `perDay` that moves along the list a step each day, so every
 * busy category is swept within a few days without reading all of them daily.
 */
export function sweepCategories(products: Array<{ categoryIds: string[] }>, day: number, perDay = CATEGORIES_PER_DAY): string[] {
  const count = new Map<string, number>();
  for (const p of products) {
    const id = p.categoryIds[1] || p.categoryIds[0];
    if (id && /^\d+$/.test(id)) count.set(id, (count.get(id) ?? 0) + 1);
  }
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id]) => id);
  if (ranked.length <= perDay) return ranked;
  const start = ((day % ranked.length) + ranked.length) % ranked.length;
  return Array.from({ length: perDay }, (_, i) => ranked[(start + i) % ranked.length]);
}
