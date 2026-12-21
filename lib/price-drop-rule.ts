/**
 * When a saved product counts as having dropped: its price falls strictly under
 * DROP_RATIO of the price it had when the alert was saved. lib/price-watch.ts
 * sends the alerts; the product page's alert box quotes the same rule.
 * Kept apart from price-watch.ts, which reads the database, so pages can import it.
 */
export const DROP_RATIO = 0.9;

/** The drop the rule asks for, as a whole percent (10). */
export const DROP_PCT = Math.round((1 - DROP_RATIO) * 100);

/**
 * The lowest price an alert does NOT fire at, rounded up to the cent: any price
 * in whole cents below it is a drop for a baseline of `price`.
 */
export function alertBelow(price: number): number {
  return Math.ceil(price * DROP_RATIO * 100 - 1e-9) / 100;
}

/** The price `pct` percent under today's, in whole cents, for the alert box's shortcuts. */
export const priceOff = (price: number, pct: number): number => Math.floor(price * (100 - pct) + 1e-6) / 100;

/** A price as a shopper types it: decimal point or comma, with or without thousands marks; null when it is not one. */
export function parsePrice(text: unknown): number | null {
  const m = /^(\d{1,6}|\d{1,3}(?:[.,]\d{3})+)(?:[.,](\d{1,2}))?$/.exec(String(text ?? '').trim());
  const n = m ? Number(`${m[1].replace(/[.,]/g, '')}.${m[2] ?? '0'}`) : 0;
  return n > 0 ? n : null;
}

/** An alert price has to be at least 1% under today's, or the email would report a drop of 0%. */
export const targetFits = (target: number, price: number): boolean => target <= price * 0.99 + 1e-9;
