/** AliExpress numbers a listing twice: the US site's number is the other one plus this. */
export const US_LISTING_OFFSET = 2 ** 51;

/** One key for both numbers of a listing, so a listing is never counted or offered as its own rival. */
export function listingKey(id: string): string {
  const n = Number(id);
  return Number.isSafeInteger(n) && n > US_LISTING_OFFSET + 1e15 ? String(n - US_LISTING_OFFSET) : id;
}

/** The other listings of an item, carried on the one card that stands for them all. */
export interface Twins {
  /** Listing keys, without the card's own. */
  ids: string[];
  /** The lowest price among them. */
  low: number;
  high: number;
}

/** How many listings a card beats on price, itself included; 0 when it is not the cheapest or they all cost the same. */
export function cheapestOf(p: { price: number | null; twins?: Twins | null }): number {
  return p.twins && p.price && p.price <= p.twins.low && p.price < p.twins.high ? p.twins.ids.length + 1 : 0;
}
