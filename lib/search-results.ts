import { listingKey, type Twins } from './listing-id';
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
  /** AliExpress's own title when `title` is a shorter one of ours. */
  originalTitle?: string;
  /** The name of its category in the page's language; '' when unknown. */
  kind?: string;
  /** Other listings of the same item that this one stands for. */
  twins?: Twins | null;
}

/** "Top > Second" as one short name: the second level, which says more. */
export function categoryName(path?: string): string {
  const [top = '', second = ''] = (path || '').split('>').map((s) => s.trim());
  return second || top;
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

/**
 * Live answers joined to what is already on the page: shown cards keep their place, a dead listing's
 * place goes to a new one, a cheaper listing of the same item takes over its card, the rest go after.
 */
export function mergeLive<T extends { id: string; title: string; twins?: Twins | null }>(shown: T[], live: LiveResults<T>): T[] {
  const fresh = new Map(live.products.map((p) => [p.id, p]));
  const standsFor = new Map(live.products.flatMap((p) => (p.twins?.ids || []).map((key) => [key, p] as const)));
  const gone = new Set(live.gone);
  const onPage = new Set(shown.map((p) => p.id));
  const used = new Set(onPage);
  const matched = shown.map((p) => {
    const same = fresh.get(p.id) || standsFor.get(listingKey(p.id));
    if (!same || (same.id !== p.id && used.has(same.id))) {
      if (same && !onPage.has(same.id)) gone.add(p.id);
      return { p, same: undefined };
    }
    used.add(same.id);
    return { p, same };
  });
  const added = [...fresh.values()].filter((p) => !used.has(p.id));
  const kept = matched.flatMap(({ p, same }) => (gone.has(p.id) && !same ? added.splice(0, 1) : [{ ...p, ...same, title: p.title }]));
  return [...kept, ...added];
}
