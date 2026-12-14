type Listing = { id?: string; title?: string; price?: number | string; imageUrl?: string; image?: string };

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
const stem = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/**
 * The listing that can stand for one side of a comparison. Search also returns filters, key switches and other parts:
 * the title has to name the product, and a price under half the typical one is a part, not a bargain.
 * `names` null: the side is bound to one exact listing, so there is nothing to tell apart.
 */
export function headlineListing(listings: Listing[] | undefined, names: string[] | null) {
  const named = (listings || [])
    .map((l) => ({ ...l, price: Number(l.price) }))
    .filter((l) => l.id && l.price > 0)
    .filter((l) => {
      if (!names) return true;
      const title = new Set(words(l.title || '').map(stem));
      return names.some((n) => words(n).length > 0 && words(n).every((w) => title.has(stem(w))));
    })
    .sort((a, b) => a.price - b.price);
  if (!named.length) return null;
  const typical = named[Math.floor(named.length / 2)].price;
  return named.find((l) => l.price >= typical / 2) ?? null;
}
