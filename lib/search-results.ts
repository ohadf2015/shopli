import type { StoreId } from './stores';

/** A product from our own records, as the search box and the search page show it. */
export interface ProductHit {
  id: string;
  title: string;
  /** null when our last reading is too old to show. */
  price: number | null;
  currency: string;
  imageUrl: string;
  rating: number;
  volume: number;
}

export type PageKind = 'collection' | 'guide' | 'compare' | 'trend';

export interface PageHit {
  kind: PageKind;
  title: string;
  href: string;
}

/** Another store's own offer, at that store's price. Never a claim that it is the same item as one of ours. */
export interface StoreHit {
  store: StoreId;
  storeName: string;
  offerId: string;
  title: string;
  price: number;
  currency: string;
  imageUrl: string;
  /** Day the store's feed last listed this price (YYYY-MM-DD). */
  readOn: string;
}

export interface Suggestions {
  products: ProductHit[];
  stores: StoreHit[];
  pages: PageHit[];
  /** False when a lookup failed, so an empty answer is not read as "no results". */
  complete: boolean;
}

export interface LiveResults<T> {
  /** False when AliExpress did not answer. */
  ok: boolean;
  products: T[];
  /** Listings we showed that AliExpress no longer has. */
  gone: string[];
}

/** One spelling per search, so typing the same thing twice is one cache entry. */
export const searchKey = (q: string, max = 64) => q.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, max);

/** A pasted link or item number opens the product page; there is nothing to suggest for it. */
export const isPastedLink = (q: string) => /https?:\/\/|www\.|aliexpress\.|\.com\b|\d{10,}/i.test(q);

/** Live answers joined to what is already on the page: shown cards keep their place, a dead listing's place goes to a new one, the rest go after. */
export function mergeLive<T extends { id: string; title: string }>(shown: T[], live: LiveResults<T>): T[] {
  const fresh = new Map(live.products.map((p) => [p.id, p]));
  const gone = new Set(live.gone);
  const have = new Set(shown.map((p) => p.id));
  const added = [...fresh.values()].filter((p) => !have.has(p.id));
  const kept = shown.flatMap((p) => (gone.has(p.id) ? added.splice(0, 1) : [{ ...p, ...fresh.get(p.id), title: p.title }]));
  return [...kept, ...added];
}
