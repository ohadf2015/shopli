import type { Recommendation } from './recommend';
import { tokenizeTitle, tokenOverlap } from './similar';
import type { NotForMe, ViewedItem } from './recently-viewed';

export type PickRow = 'instead' | 'with' | 'surprise' | 'return';

/** Sets cut by season or price, not by use: products in them don't go together. */
export const BROAD_SETS = new Set(['halloween', 'summer-essentials', 'back-to-school', 'gadgets-under-10', 'advent-and-stocking-stuffers']);

/** A row needs this many picks to show; fewer reads as an accident. */
export const MIN_ROW = 2;

export interface PicksCopy {
  instead: string;
  /** One line under the "instead" heading: the row holds similar listings, not confirmed better buys. */
  insteadNote: string;
  with: string;
  surprise: string;
  surpriseLine: string;
  another: string;
  badge: string;
  less: (amount: string) => string;
  orders: (n: string) => string;
  back: string;
  backLine: string;
  hide: string;
}

export const PICKS_COPY: Record<string, PicksCopy> = {
  en: { instead: 'Similar listings', insteadNote: 'These are not confirmed better buys.', with: 'Goes with it', surprise: 'Surprise me', surpriseLine: 'Tap for a find you might not expect.', another: 'Another surprise', badge: 'Surprise', less: (a) => `${a} less`, orders: (n) => `${n}+ orders`, back: 'Still deciding?', backLine: 'Similar listings, cheapest first.', hide: 'Hide' },
  he: { instead: 'מוצרים דומים', insteadNote: 'לא אישרנו שהם קנייה טובה יותר.', with: 'הולך טוב עם זה', surprise: 'תפתיעו אותי', surpriseLine: 'לחצו כדי לגלות מציאה שלא ציפיתם לה.', another: 'עוד הפתעה', badge: 'הפתעה', less: (a) => `${a} פחות`, orders: (n) => `${n}+ הזמנות`, back: 'עדיין מתלבטים?', backLine: 'מוצרים דומים, מהזול ביותר.', hide: 'הסתרה' },
  fr: { instead: 'Annonces similaires', insteadNote: 'Rien ne confirme que ce sont de meilleures affaires.', with: 'Va bien avec', surprise: 'Surprenez-moi', surpriseLine: 'Touchez pour une trouvaille inattendue.', another: 'Une autre surprise', badge: 'Surprise', less: (a) => `${a} de moins`, orders: (n) => `${n}+ commandes`, back: 'Vous hésitez encore ?', backLine: 'Annonces similaires, la moins chère en premier.', hide: 'Masquer' },
  de: { instead: 'Ähnliche Angebote', insteadNote: 'Es ist nicht bestätigt, dass sie ein besserer Kauf sind.', with: 'Passt dazu', surprise: 'Überrasch mich', surpriseLine: 'Tippe für einen Fund, den du nicht erwartest.', another: 'Noch eine Überraschung', badge: 'Überraschung', less: (a) => `${a} günstiger`, orders: (n) => `${n}+ Bestellungen`, back: 'Noch unentschlossen?', backLine: 'Ähnliche Angebote, das günstigste zuerst.', hide: 'Ausblenden' },
  es: { instead: 'Anuncios parecidos', insteadNote: 'No está confirmado que sean mejores compras.', with: 'Combina con esto', surprise: 'Sorpréndeme', surpriseLine: 'Toca para descubrir algo que no esperabas.', another: 'Otra sorpresa', badge: 'Sorpresa', less: (a) => `${a} menos`, orders: (n) => `${n}+ pedidos`, back: '¿Todavía lo estás pensando?', backLine: 'Anuncios parecidos, el más barato primero.', hide: 'Ocultar' },
  it: { instead: 'Annunci simili', insteadNote: 'Non è confermato che siano acquisti migliori.', with: 'Si abbina bene', surprise: 'Sorprendimi', surpriseLine: 'Tocca per una scoperta che non ti aspetti.', another: "Un'altra sorpresa", badge: 'Sorpresa', less: (a) => `${a} in meno`, orders: (n) => `${n}+ ordini`, back: 'Ancora indeciso?', backLine: 'Annunci simili, il più economico per primo.', hide: 'Nascondi' },
  ru: { instead: 'Похожие товары', insteadNote: 'Не подтверждено, что это более выгодная покупка.', with: 'Подойдёт к нему', surprise: 'Удиви меня', surpriseLine: 'Нажмите, чтобы увидеть неожиданную находку.', another: 'Ещё сюрприз', badge: 'Сюрприз', less: (a) => `на ${a} дешевле`, orders: (n) => `${n}+ заказов`, back: 'Всё ещё выбираете?', backLine: 'Похожие товары, сначала самые дешёвые.', hide: 'Скрыть' },
};

export const picksCopy = (lang?: string) => PICKS_COPY[lang || 'en'] || PICKS_COPY.en;

export type ReasonKind = 'cheaper' | 'orders' | 'none';

export interface PickCard {
  productId: string;
  title: string;
  imageUrl: string;
  price: number;
  category: string;
  stars: number;
  why: string;
  reason: ReasonKind;
  overlap?: number;
  samePath?: boolean;
}

const ORDERS_MIN = 50;

function fmtCount(n: number, lang: string): string {
  const locale = lang === 'he' ? 'he-IL' : lang === 'en' ? 'en-US' : lang;
  try {
    return Math.floor(n).toLocaleString(locale);
  } catch {
    return String(Math.floor(n));
  }
}

/**
 * One true line per card: how much less it costs than this product (same currency, fresh price),
 * otherwise how many orders AliExpress has recorded for it. Nothing when neither is known.
 */
export function pickCard(r: Recommendation, src: { price: number; currency: string }, sym: string, lang: string, row: PickRow): PickCard | null {
  if (r.price == null || !(r.price > 0)) return null;
  const copy = picksCopy(lang);
  const base = { productId: r.productId, title: r.title, imageUrl: r.imageUrl, price: r.price, category: r.category, overlap: r.overlap, samePath: r.samePath, stars: r.rating > 0 ? Math.round((r.rating / 20) * 10) / 10 : 0 };
  const diff = src.price - r.price;
  if (row === 'instead' && r.currency === src.currency && diff >= Math.max(1, src.price * 0.05)) {
    return { ...base, why: copy.less(`${sym}${diff.toFixed(2)}`), reason: 'cheaper' };
  }
  if (r.volume >= ORDERS_MIN) return { ...base, why: copy.orders(fmtCount(r.volume, lang)), reason: 'orders' };
  return { ...base, why: '', reason: 'none' };
}

/** How strongly this visitor's recent views point at a pick: shared name words or category, and a price near what they look at. */
export function interest(card: Pick<PickCard, 'title' | 'category' | 'price'>, viewed: ViewedItem[], currentId: string): number {
  const others = viewed.filter((v) => v.id !== currentId);
  if (!others.length) return 0;
  const words = new Set(tokenizeTitle(card.title));
  let score = 0;
  for (const v of others.slice(0, 10)) {
    if ((card.category && v.category === card.category) || tokenOverlap(words, new Set(tokenizeTitle(v.title))) >= 0.2) score += 1;
  }
  const prices = others.map((v) => v.price).filter((p) => p > 0).sort((a, b) => a - b);
  if (prices.length >= 3) {
    const mid = prices[Math.floor(prices.length / 2)];
    if (card.price >= mid / 2 && card.price <= mid * 2) score += 0.5;
  }
  return Math.min(score, 3);
}

/**
 * Orders a row for this visitor, on their device only: hidden products go,
 * categories they hid sink, picks near what they've been looking at rise.
 */
export function personalize<T extends PickCard>(cards: T[], viewed: ViewedItem[], nfm: NotForMe, currentId: string): T[] {
  return cards
    .filter((c) => !nfm.ids.includes(c.productId))
    .map((c, n) => ({ c, n, hide: (c.category && nfm.categories[c.category]) || 0, like: interest(c, viewed, currentId) }))
    .sort((a, b) => a.hide - b.hide || b.like - a.like || a.n - b.n)
    .map((x) => x.c);
}

/** Next surprise: unseen, not hidden; picks near past views count double. `rand` in [0, 1). */
export function nextSurprise<T extends PickCard>(pool: T[], shown: string[], viewed: ViewedItem[], nfm: NotForMe, currentId: string, rand: number): T | null {
  let left = pool.filter((c) => !nfm.ids.includes(c.productId) && !(c.category && nfm.categories[c.category]) && !shown.includes(c.productId));
  if (!left.length) left = pool.filter((c) => !nfm.ids.includes(c.productId) && c.productId !== shown[shown.length - 1]);
  if (!left.length) return null;
  const weights = left.map((c) => (interest(c, viewed, currentId) > 0 ? 2 : 1));
  let x = rand * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < left.length; i++) {
    x -= weights[i];
    if (x < 0) return left[i];
  }
  return left[left.length - 1];
}

const VIA_KEY = 'shopli_pick_via';

/** Remember which row led to a product, for this tab only, so its view and buy click can say so. */
export function rememberVia(productId: string, row: PickRow) {
  try {
    const m = JSON.parse(sessionStorage.getItem(VIA_KEY) || '{}');
    m[productId] = row;
    sessionStorage.setItem(VIA_KEY, JSON.stringify(m));
  } catch {
    /* storage blocked */
  }
}

export function viaFor(productId: string | undefined): PickRow | undefined {
  if (!productId) return undefined;
  try {
    const v = JSON.parse(sessionStorage.getItem(VIA_KEY) || '{}')[productId];
    return v === 'instead' || v === 'with' || v === 'surprise' || v === 'return' ? v : undefined;
  } catch {
    return undefined;
  }
}
