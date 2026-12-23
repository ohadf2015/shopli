// Types, paths and wording shared with the browser. The checked codes themselves stay in lib/coupons.ts, on the server.

import { clampDescription } from './seo';

/**
 * Seller codes that AliExpress checkout accepted for a given country. The affiliate API hands out
 * codes without saying where they work, and checkout refuses many of them, so only a checked code is shown.
 * lib/coupon-checks.json is written by scripts/coupon-check.
 */
export interface CheckedCoupon {
  code: string;
  country: string;
  productId: string;
  title: string;
  titleEn: string;
  kind: CouponKind;
  imageUrl: string;
  /** Item price and the amount the code took off, both read at checkout on `checkedOn`. */
  price: number;
  off: number;
  currency: string;
  minSpend: number;
  stars: number;
  sold30: number;
  endsAt: string;
  checkedOn: string;
}

export const COUPON_KINDS = ['tools', 'car', 'tech', 'home', 'beauty', 'fashion', 'fun'] as const;
export type CouponKind = (typeof COUPON_KINDS)[number];

export const COUPONS_PATH = '/il/coupons';
export const COUPONS_MD_PATH = '/il/coupons.md';
/** A code nobody has tried at checkout for this long is not shown. */
export const CHECK_MAX_AGE_DAYS = 14;
/** Fewer live codes than this and the page asks not to be indexed. */
export const COUPONS_MIN_INDEXED = 6;

export const afterCode = (c: Pick<CheckedCoupon, 'off' | 'price'>) => Math.max(0, c.price - c.off);
export const ils = (n: number) => `₪${n.toLocaleString('he-IL', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const dayMonth = (iso: string) => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}`;
const HE_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const monthYear = (iso: string) => `${HE_MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
/** Sentence a page adds to its description when it shows checked codes. */
const couponNote = (n: number) => (n === 1 ? 'כולל קוד קופון שנבדק בישראל.' : `כולל ${n} קודי קופון שנבדקו בישראל.`);
/** The description with the coupon sentence at its end, shortened first so search results do not cut the sentence off. */
export const withCouponNote = (description: string, n: number) => {
  if (!n) return description;
  const note = couponNote(n);
  return `${clampDescription(description, 158 - note.length)} ${note}`;
};
export const lastCheck = (list: CheckedCoupon[]) => list.map((c) => c.checkedOn).sort().pop() || '';

/** A checked code in the shape the product page chip shows, with the terms a buyer needs before copying it. */
export function pdpPromo(c: CheckedCoupon | null) {
  if (!c) return null;
  const min = c.minSpend > c.off + 1 ? ` בהזמנה מעל ${ils(c.minSpend)}` : '';
  return { code: c.code, value: `${ils(c.off)} הנחה${min}`, minSpend: c.minSpend, endsAt: c.endsAt };
}
