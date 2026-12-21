import { specsAgree, titlesOverlap, worthSwitching, MIN_PRICE_RATIO } from './duplicates';
import { listingKey, type Twins } from './listing-id';

export interface Groupable {
  id: string;
  title: string;
  /** AliExpress's own title, which still holds the specs a short rewritten one drops. */
  originalTitle?: string | null;
  price: number | null;
  currency?: string;
  imageUrl?: string;
  rating?: number;
  volume?: number;
  twins?: Twins | null;
}

const photoKey = (url?: string) => (url || '').replace(/^https?:\/\/[^/]+/, '').replace(/_\d+x\d+.*$/, '');
const nameKey = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** A short name such as "electric milk frother" fits many different items. */
const MIN_NAME_WORDS = 6;

/** Same photo or same long name, and nothing in the names, prices or currencies that says it is another version. */
function sameItem(a: Groupable, b: Groupable): boolean {
  const [x, y] = [a.originalTitle || a.title, b.originalTitle || b.title];
  const [low, high] = [Math.min(a.price!, b.price!), Math.max(a.price!, b.price!)];
  const alike = !!a.imageUrl && photoKey(a.imageUrl) === photoKey(b.imageUrl);
  const named = nameKey(x) === nameKey(y);
  if (!alike && !(named && nameKey(x).split(' ').length >= MIN_NAME_WORDS)) return false;
  return a.currency === b.currency && low >= high * MIN_PRICE_RATIO && specsAgree(x, y) && (named || titlesOverlap(x, y));
}

/**
 * One card per item. Listings come in ranked; a group keeps its best place and is shown by its
 * best-ranked listing, unless another one is clearly cheaper from a seller nearly as good. A repeat
 * that may be another pack size is left out, as two cards with one photo look like a fault, but it
 * is not counted as the same item.
 */
export function groupSameItem<T extends Groupable>(items: T[]): T[] {
  const groups: T[][] = [];
  const byKey = new Map<string, T[]>();
  for (const item of items) {
    const words = nameKey(item.originalTitle || item.title);
    const id = `id:${listingKey(item.id)}`;
    const photo = item.imageUrl ? `photo:${photoKey(item.imageUrl)}` : '';
    const name = words.split(' ').length >= MIN_NAME_WORDS ? `name:${words}` : '';
    const same = (g?: T[]) => !!g && !!item.price && item.price > 0 && !!g[0].price && sameItem(g[0], item);
    const named = byKey.get(name);
    const group = byKey.get(id) || byKey.get(photo) || (same(named) ? named : undefined);
    if (!group) {
      const fresh = [item];
      groups.push(fresh);
      for (const k of [id, photo, name]) if (k && !byKey.has(k)) byKey.set(k, fresh);
      continue;
    }
    if (!group.some((g) => listingKey(g.id) === listingKey(item.id)) && same(group)) group.push(item);
  }
  return groups.map((group) => {
    const top = group[0];
    const cheaper = group
      .slice(1)
      .filter((o) => worthSwitching({ price: top.price!, rating: top.rating || 0 }, { price: o.price!, rating: o.rating || 0, volume: o.volume || 0 }))
      .sort((a, b) => a.price! - b.price!)[0];
    const lead = cheaper || top;
    const others = group.filter((o) => o !== lead);
    const own = listingKey(lead.id);
    const ids = new Set([...others.map((o) => listingKey(o.id)), ...group.flatMap((o) => o.twins?.ids || [])].filter((id) => id !== own));
    if (!ids.size) return { ...lead, twins: null };
    const prices = [...others.map((o) => o.price!), ...group.flatMap((o) => (o.twins ? [o.twins.low, o.twins.high] : []))];
    return { ...lead, twins: { ids: [...ids], low: Math.min(...prices), high: Math.max(...prices) } };
  });
}

/** Other listings among our records with the viewed listing's photo and nothing that says they are another version. */
export function recordedTwins<T extends { product_id: string; title: string; price: number; currency: string; image_url: string }>(viewed: Groupable & { price: number }, rows: T[]): T[] {
  const photo = photoKey(viewed.imageUrl);
  if (!photo) return [];
  const own = listingKey(viewed.id);
  return rows.filter(
    (r) => photoKey(r.image_url) === photo && listingKey(r.product_id) !== own && r.price > 0 && sameItem(viewed, { id: r.product_id, title: r.title, price: r.price, currency: r.currency, imageUrl: r.image_url })
  );
}
