/** A product card on an empty page (wishlist, compare, trend hub), with the one fact our records back about it. */
export interface ExploreCard {
  productId: string;
  title: string;
  imageUrl: string;
  price: number;
  /** Plain fact line under the price; empty when the chip is the badge or the stars. */
  why: string;
  badge: string;
  tone: 'drop' | 'hot';
  stars: number;
  /** The earlier price a verified drop is measured from. */
  usual?: number;
}

const COPY: Record<string, { sold: (n: string) => string }> = {
  en: { sold: (n) => `${n} sold a day` },
  he: { sold: (n) => `${n} נמכרים ביום` },
  fr: { sold: (n) => `${n} vendus par jour` },
  de: { sold: (n) => `${n} pro Tag verkauft` },
  es: { sold: (n) => `${n} vendidos al día` },
  it: { sold: (n) => `${n} venduti al giorno` },
  ru: { sold: (n) => `${n} продаж в день` },
};

export const exploreCopy = (lang: string) => COPY[lang] || COPY.en;
