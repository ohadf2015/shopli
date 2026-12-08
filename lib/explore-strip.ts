import { priceDropProof, type PricePoint } from './verdict';
import { medianDailyRate } from './daily-rate';
import { BESTSELLER_MIN_PER_DAY } from './picks';
import type { Recommendation } from './recommend';

/**
 * The "keep exploring" strip under a product page's buy button: a few similar
 * products, each with the one fact our own records can back about it.
 *
 * Which fact, in order: a verified price drop (lib/verdict.ts priceDropProof,
 * the same proof the product page itself uses), then how many it sells a day
 * (lib/daily-rate.ts, shown from the same bar the "best seller" pick uses),
 * then the seller's positive-feedback rate as stars. A product with none of
 * the three is shown with no claim at all.
 */

export const EXPLORE_STRIP_SIZE = 4;
/** A strip of one card is not a strip. */
export const EXPLORE_STRIP_MIN = 2;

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

export interface ExploreStrip {
  cards: ExploreCard[];
  /** A similar product that is not in the strip, for the "next product" link. */
  nextId: string | null;
}

type History = Array<PricePoint & { volume: number }>;

const COPY: Record<string, { heading: string; next: string; sold: (n: string) => string }> = {
  en: { heading: 'Keep exploring', next: 'Next product', sold: (n) => `${n} sold a day` },
  he: { heading: 'ממשיכים לגלות', next: 'המוצר הבא', sold: (n) => `${n} נמכרים ביום` },
  fr: { heading: 'Continuer à explorer', next: 'Produit suivant', sold: (n) => `${n} vendus par jour` },
  de: { heading: 'Weiter stöbern', next: 'Nächstes Produkt', sold: (n) => `${n} pro Tag verkauft` },
  es: { heading: 'Sigue explorando', next: 'Siguiente producto', sold: (n) => `${n} vendidos al día` },
  it: { heading: 'Continua a esplorare', next: 'Prodotto successivo', sold: (n) => `${n} venduti al giorno` },
  ru: { heading: 'Смотрите дальше', next: 'Следующий товар', sold: (n) => `${n} продаж в день` },
};

export const exploreCopy = (lang: string) => COPY[lang] || COPY.en;

/** Pure: the cards and the next link, from a product's similar items and their daily records. */
export function buildExploreStrip(
  items: Recommendation[],
  histories: Record<string, History>,
  lang: string,
  size = EXPLORE_STRIP_SIZE
): ExploreStrip | null {
  const priced = items.filter((i) => i.price != null && i.price > 0 && i.imageUrl && i.title);
  const picked = priced.slice(0, size);
  if (picked.length < EXPLORE_STRIP_MIN) return null;
  const locale = lang === 'he' ? 'he-IL' : lang;
  const c = exploreCopy(lang);

  const cards = picked.map((i): ExploreCard => {
    const price = i.price as number;
    const history = histories[i.productId] || [];
    const base = { productId: i.productId, title: i.title, imageUrl: i.imageUrl, price };
    const drop = priceDropProof({ priceNow: price, history });
    if (drop) return { ...base, why: '', badge: `−${drop.pct}%`, tone: 'drop', stars: 0, usual: drop.wasPrice };
    const rate = medianDailyRate(history.map((h) => ({ day: h.day, volume: h.volume })));
    if (rate != null && rate >= BESTSELLER_MIN_PER_DAY) {
      return { ...base, why: c.sold(Math.round(rate).toLocaleString(locale)), badge: '', tone: 'hot', stars: 0 };
    }
    // The seller's positive-feedback rate (0-100) on the 1-5 scale the rest of the site uses.
    const stars = i.rating > 0 ? Math.round((i.rating / 20) * 10) / 10 : 0;
    return { ...base, why: '', badge: '', tone: 'hot', stars };
  });

  const shown = new Set(cards.map((x) => x.productId));
  const next = items.find((i) => !shown.has(i.productId) && i.title);
  return { cards, nextId: next ? next.productId : cards[0].productId };
}
