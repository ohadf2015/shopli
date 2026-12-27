/** Live lookups behind a trend theme page (lib/trend-themes.ts). Server only. */
import { searchMoodSlots, type SearchProduct } from './aliexpress';
import { distinct } from './winter';
import { pickTop } from './trend-pick';
import { fitsTheme, type TrendTheme } from './trend-themes';

/** Cards shown in a section. One more is kept, because the pick that opens the page is not repeated in its section. */
export const PER_SECTION = 4;
/** A section with fewer cards than this is left out. */
export const MIN_PER_SECTION = 2;

export interface ThemeCard {
  id: string; title: string; originalTitle: string | null; price: number; originalPrice: number | null; currency: string | null;
  imageUrl: string; affiliateLink: string; rating: number; reviewCount: number; volume: number; shopName: string | null;
  discount: string | null; freeShipping: boolean; promoCode: any;
}
export interface ThemeSection { key: string; pickId: string; products: ThemeCard[] }
export interface ThemeData { sections: ThemeSection[]; checkedAt: string }

/** One card per photo: the same item is often sold by several shops under one picture. */
export function onePerPhoto<T extends { imageUrl?: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((p) => !!p.imageUrl && !seen.has(p.imageUrl) && !!seen.add(p.imageUrl));
}

const middlePrice = (list: { price: number }[]): number => list.map((p) => p.price).sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** The section's cards with our pick first, or null when too few are left to compare. */
export function sectionFrom<T extends { id: string; title: string; price: number; imageUrl?: string; rating?: number; volume?: number }>(found: T[]): { pick: T; products: T[] } | null {
  const priced = found.filter((p) => p.price > 0);
  // A fraction of the middle price is a new-buyer price or one cup of the set in the photo, not what the item costs.
  const usable = distinct(onePerPhoto(priced.filter((p) => p.price >= middlePrice(priced) / 5)), 8);
  if (usable.length < MIN_PER_SECTION) return null;
  const middle = middlePrice(usable);
  const fair = usable.filter((p) => p.price >= middle / 2 && p.price <= middle * 2);
  const pick = pickTop(fair.map((p) => ({ ...p, reviews: null }))) ?? fair[0];
  const top = usable.find((p) => p.id === pick.id)!;
  return { pick: top, products: [top, ...usable.filter((p) => p.id !== top.id)].slice(0, PER_SECTION + 1) };
}

const card = (p: SearchProduct): ThemeCard => ({
  id: p.id, title: p.title, originalTitle: p.originalTitle ?? null, price: p.price, originalPrice: p.originalPrice ?? null,
  currency: p.currency ?? null, imageUrl: p.imageUrl, affiliateLink: p.affiliateLink, rating: p.rating ?? 0, reviewCount: p.reviewCount ?? 0,
  volume: p.volume ?? 0, shopName: p.shopName ?? null, discount: p.discount ?? null, freeShipping: !!p.freeShipping, promoCode: p.promoCode ?? null,
});

export async function buildTheme(theme: TrendTheme, region: string): Promise<ThemeData> {
  const slots = theme.slots.map((s) => ({ ...s, fits: (p: SearchProduct) => fitsTheme(s, p) }));
  const found = await searchMoodSlots(region, slots, 10).catch(() => theme.slots.map(() => [] as SearchProduct[]));
  const sections = theme.slots.flatMap((s, i) => {
    const made = sectionFrom((found[i] || []).map(card));
    return made ? [{ key: s.key, pickId: made.pick.id, products: made.products }] : [];
  });
  return { sections, checkedAt: new Date().toISOString() };
}
