import type { SearchProduct } from './aliexpress';
import { COLLECTIONS, type CollectionDef } from './collections';
import { PDP_BODY_COPY } from './pdp-body-copy';
import { numberLocale, priceText, type PageLang } from './page-format';
import { shownListPrice } from './verdict';

/**
 * PDP content builders — generate unique, structured content per product so
 * PDPs are not thin pages (spec: docs/PDP-V1-SPEC.md, council finding #4).
 * The page's texts come in every page language. buildPdpDescription and buildPdpAbout
 * stay he/en (he = rtl): the structured data and the en/he meta description use them.
 */

export interface SpecRow {
  label: string;
  value: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

const t = (rtl: boolean, he: string, en: string) => (rtl ? he : en);

export function buildPdpDescription(p: SearchProduct, rtl: boolean): string {
  const price = p.price.toFixed(2);
  const parts: string[] = [
    t(rtl, `${p.title} במחיר ${price} ${p.currency}`, `${p.title} for ${price} ${p.currency}`),
  ];
  parts.push(
    p.freeShipping
      ? t(rtl, 'משלוח חינם', 'free shipping')
      : t(rtl, 'לפני דמי משלוח, אם יש', 'before any shipping fee')
  );
  if (p.categoryPath) {
    parts.push(t(rtl, `בקטגוריית ${p.categoryPath}`, `in ${p.categoryPath}`));
  }
  return parts.join(t(rtl, ' · ', ' · ')) + '.';
}

export function buildPdpAbout(p: SearchProduct, rtl: boolean): string {
  const parts = [buildPdpDescription(p, rtl)];
  if (p.shopName) parts.push(t(rtl, `נמכר על ידי ${p.shopName}.`, `Sold by ${p.shopName}.`));
  const rate = Math.round(p.rating);
  if (rate > 0 && p.volume > 0) {
    const orders = p.volume.toLocaleString('en-US');
    parts.push(
      t(rtl, `${rate}% מהקונים מדרגים אותו לחיוב, מתוך יותר מ-${orders} הזמנות.`, `${rate}% of buyers rate it positively, across more than ${orders} orders.`)
    );
  } else if (rate > 0) {
    parts.push(t(rtl, `${rate}% מהקונים מדרגים אותו לחיוב.`, `${rate}% of buyers rate it positively.`));
  } else if (p.volume > 0) {
    const orders = p.volume.toLocaleString('en-US');
    parts.push(t(rtl, `יותר מ-${orders} הזמנות עד כה.`, `More than ${orders} orders so far.`));
  }
  parts.push(
    t(
      rtl,
      'הרכישה מתבצעת באלי אקספרס, תחת מדיניות ההגנה על הקונים שלה, וזמן המשלוח תלוי ביעד ובמהירות המשלוח שבוחרים בקופה. Shopli משווה את המחיר להיסטוריה שלו כדי שתדעו אם זה דיל אמיתי.',
      'You complete the purchase on AliExpress under its buyer protection, and delivery time depends on your destination and the shipping speed you pick at checkout. Shopli checks the price against its history so you can tell whether this is a real deal.'
    )
  );
  return parts.join(' ');
}

/** The description a visitor reads, in the page's language. */
export function pdpAboutText(p: SearchProduct, lang: PageLang): string {
  if (lang === 'en' || lang === 'he') return buildPdpAbout(p, lang === 'he');
  const c = PDP_BODY_COPY[lang].about;
  const rate = Math.round(p.rating);
  return [
    c.lead(p.title, priceText(p.price, p.currency, lang), p.freeShipping, p.categoryPath),
    p.shopName && c.soldBy(p.shopName),
    rate > 0 && c.rated(rate),
    p.volume > 0 && c.orders(p.volume.toLocaleString(numberLocale(lang)), p.volume),
    c.closing,
  ]
    .filter(Boolean)
    .join(' ');
}

export function buildPdpSpecs(p: SearchProduct, lang: PageLang): SpecRow[] {
  const c = PDP_BODY_COPY[lang];
  const rows: SpecRow[] = [{ label: c.price, value: priceText(p.price, p.currency, lang) }];
  const listPrice = shownListPrice(p);
  if (listPrice != null) {
    rows.push({ label: c.listPrice, value: priceText(listPrice, p.currency, lang) });
  }
  if (p.discount && (listPrice != null || p.originalPrice == null)) rows.push({ label: c.sellerDiscount, value: p.discount });
  if (p.categoryPath) rows.push({ label: c.category, value: p.categoryPath });
  if (p.shopName) rows.push({ label: c.seller, value: p.shopName });
  rows.push({ label: c.shipping, value: p.freeShipping ? c.free : c.atCheckout });
  if (p.volume > 0) rows.push({ label: c.sold, value: c.units(p.volume.toLocaleString(numberLocale(lang)), p.volume) });
  return rows;
}

export function buildPdpProsCons(
  p: SearchProduct,
  rtl: boolean
): { pros: string[]; cons: string[] } {
  const pros: string[] = [];
  const cons: string[] = [];
  if (p.rating >= 90) {
    pros.push(
      t(rtl, `דירוג חיובי גבוה (${p.rating}%) באלי אקספרס`, `High positive rating (${p.rating}%) on AliExpress`)
    );
  } else if (p.rating > 0) {
    cons.push(t(rtl, `דירוג בינוני בלבד (${p.rating}%)`, `Moderate rating only (${p.rating}%)`));
  }
  if (p.freeShipping) {
    pros.push(t(rtl, 'משלוח חינם', 'Free shipping'));
  }
  if (p.volume >= 10000) {
    pros.push(
      t(rtl, `מוצר פופולרי — מעל ${p.volume.toLocaleString('en-US')} רכישות`, `Popular — over ${p.volume.toLocaleString('en-US')} orders`)
    );
  }
  cons.push(t(rtl, 'זמן משלוח ארוך יחסית (משלוח בינלאומי)', 'Relatively long international shipping time'));
  return { pros, cons };
}

export function buildPdpFaq(p: SearchProduct, lang: PageLang): FaqItem[] {
  const c = PDP_BODY_COPY[lang].faq;
  return [
    { q: c.shipping, a: p.freeShipping ? c.shippingFree : c.shippingPaid },
    { q: c.delivery, a: c.deliveryA },
    { q: c.where, a: c.whereA },
    { q: c.returns, a: c.returnsA },
  ];
}

/** Rank collections by keyword overlap with product title/category. */
export function relatedCollections(p: Pick<SearchProduct, 'title' | 'category' | 'categoryPath'>, limit = 4): CollectionDef[] {
  const words = new Set(`${p.title} ${p.category} ${p.categoryPath}`.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  return COLLECTIONS.map((c) => {
    let score = 0;
    for (const kw of c.keywords || []) {
      for (const token of kw.toLowerCase().split(/\s+/)) {
        if (token.length > 3 && words.has(token)) score += 1;
      }
    }
    return { c, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.c);
}

/**
 * Product resolution for PDP GSSP (docs/specs/pdp-hard-404.md).
 * Order: AliExpress by-id fetch, then our own daily-sweep store (when wired),
 * then the local demo catalog. Returns null only when all miss — GSSP must map
 * that to `{ notFound: true }` (hard 404; pages/404.tsx then offers live picks).
 * Deps are injectable so tests can cover outage/stale-id paths without network.
 */
export type ResolvePdpProductDeps = {
  getProductsByIds: (ids: string[], region: string) => Promise<SearchProduct[]>;
  /** Optional: a stored copy of the product from the daily sweep. */
  getStoredProduct?: (id: string, region: string) => Promise<SearchProduct | null>;
  getDemoProductById: (
    id: string,
    region: string,
    currency: string
  ) => SearchProduct | null;
  /**
   * Optional: how long to wait on the live API before serving the stored copy.
   * Needs getStoredProduct; without either, the live answer is awaited in full.
   */
  liveBudgetMs?: number;
  /** After the budget, how long to keep waiting on the live call when no stored copy exists. */
  liveGraceMs?: number;
};

const LIVE_GRACE_MS = 5000;

export async function resolvePdpProduct(
  productId: string,
  region: string,
  currency: string,
  deps: ResolvePdpProductDeps
): Promise<SearchProduct | null> {
  const live = deps
    .getProductsByIds([productId], region)
    .then((products) => products[0] || null)
    .catch(() => null);

  let product: SearchProduct | null = null;
  let storedTried = false;
  const budget = deps.liveBudgetMs;
  if (budget && budget > 0 && deps.getStoredProduct) {
    // A slow AliExpress answer (rate limit retry, hung socket) used to hold the
    // whole page: on a client-side tap nothing happens until it returns, which
    // reads as a dead link. Past the budget, serve our own stored copy if we
    // have one and let the live call finish (or fail) on its own.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = Symbol('late');
    const first = await Promise.race([
      live,
      new Promise<typeof late>((resolve) => {
        timer = setTimeout(() => resolve(late), budget);
      }),
    ]);
    if (timer) clearTimeout(timer);
    if (first !== late) {
      product = first;
    } else {
      storedTried = true;
      const stored = await deps.getStoredProduct(productId, region).catch(() => null);
      // Capped: an API that retries past the function limit turns a page we
      // could still answer into a 504 for the crawler.
      product = stored || (await Promise.race([live, new Promise<null>((r) => setTimeout(() => r(null), deps.liveGraceMs ?? LIVE_GRACE_MS))]));
    }
  } else {
    product = await live;
  }

  if (!product && deps.getStoredProduct && !storedTried) {
    try {
      product = await deps.getStoredProduct(productId, region);
    } catch {
      product = null;
    }
  }
  if (!product) {
    product = deps.getDemoProductById(productId, region, currency);
  }
  return product;
}

/** Next.js GSSP return when product cannot be resolved from any source. */
export function pdpGsspWhenMissing(): { notFound: true } {
  return { notFound: true };
}
