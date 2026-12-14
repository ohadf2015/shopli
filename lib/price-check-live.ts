import { getProductsByIds } from './aliexpress';
import { getPriceHistory, WATCH_NEW_PER_DAY, watchProduct } from './trend-velocity';
import { priceCheck, type PriceCheckResult } from './agent';

function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

/** `watch` adds the product to the daily record, up to `cap` new ones a day; off for crawler-facing reads, where any id can arrive. */
export function livePriceCheck(input: unknown, region: string, { watch = true, cap = WATCH_NEW_PER_DAY } = {}): Promise<PriceCheckResult> {
  return priceCheck(input, region, {
    getProduct: (id, r) => within(getProductsByIds([id], r).then((ps) => ps[0] || null).catch(() => null), 6000, null),
    getHistory: (id, r) => within(getPriceHistory(id, r), 2000, []),
    watch: watch
      ? async (id, r, p) => {
          await within(watchProduct(r, { id, volume: p.volume, price: p.price }, 'id', cap), 2000, false);
        }
      : undefined,
  });
}
