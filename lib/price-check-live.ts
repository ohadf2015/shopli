import { getProductsByIds } from './aliexpress';
import { getPriceHistory, watchProduct } from './trend-velocity';
import { priceCheck, type PriceCheckResult } from './agent';

function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

/** `watch` adds the product to the daily record, `via` says when an assistant's visitor did; off for crawler-facing reads, where any id can arrive. */
export function livePriceCheck(input: unknown, region: string, { watch = true, via = null }: { watch?: boolean; via?: 'landing' | null } = {}): Promise<PriceCheckResult> {
  return priceCheck(input, region, {
    getProduct: (id, r) => within(getProductsByIds([id], r).then((ps) => ps[0] || null).catch(() => null), 6000, null),
    getHistory: (id, r) => within(getPriceHistory(id, r), 2000, []),
    watch: watch
      ? async (id, r, p) => {
          await within(watchProduct(r, { id, volume: p.volume, price: p.price }, 'id', via), 2000, false);
        }
      : undefined,
  });
}
