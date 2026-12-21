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
