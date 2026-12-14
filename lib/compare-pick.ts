type Listing = { id?: string; title?: string; price?: number | string; imageUrl?: string; image?: string };

/**
 * The cheapest listing that can stand for one side of a comparison. The listings already name the product
 * (lib/compare-sides.ts); a price under half the typical one is still a part, not a bargain.
 */
export function headlineListing(listings: Listing[] | undefined) {
  const priced = (listings || [])
    .map((l) => ({ ...l, price: Number(l.price) }))
    .filter((l) => l.id && l.price > 0)
    .sort((a, b) => a.price - b.price);
  if (!priced.length) return null;
  const typical = priced[Math.floor((priced.length - 1) / 2)].price;
  return priced.find((l) => l.price >= typical / 2) ?? null;
}
