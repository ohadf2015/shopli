import { judge, MIN_READINGS, type PriceTotals } from './verdict';

/**
 * The product page's price verdict in a few words, for a search row or card.
 * low: the lowest we recorded in `n` days. under / over: `n` percent from its usual price.
 */
export interface DealTag {
  kind: 'low' | 'under' | 'over';
  n: number;
}

/** null for an ordinary price, a badly rated product, or one we have not watched long enough. */
export function dealTag(totals: PriceTotals | undefined, price: number, rating: number): DealTag | null {
  if (!totals || totals.readings < MIN_READINGS || !(price > 0) || !(totals.median > 0)) return null;
  const v = judge(totals, price, rating);
  if (v.kind === 'good') return v.isLowest ? { kind: 'low', n: totals.spanDays } : { kind: 'under', n: -v.vsMedianPct };
  return v.kind === 'wait' ? { kind: 'over', n: v.vsMedianPct } : null;
}

export const isGoodPrice = (d: DealTag | null | undefined): boolean => !!d && d.kind !== 'over';
