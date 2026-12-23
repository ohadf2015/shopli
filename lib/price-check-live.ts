import { getProductsByIds, otherListingId } from './aliexpress';
import { readPriceHistory, watchProduct } from './trend-velocity';
import { priceCheck, type PriceCheckResult } from './agent';
import { recordedReadings } from './swept-prices';
import type { PricePoint } from './verdict';
import type { SearchProduct } from './aliexpress';

function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

/** One product, two listing numbers (US and everywhere else): the longer daily record wins, since the winner is what gets recorded from then on. Null when a read failed and neither holds anything. */
export function longerRecord(id: string, own: PricePoint[] | null, otherId: string | null, other: PricePoint[] | null): { id: string; points: PricePoint[] | null } {
  if (otherId && other && recordedReadings(other) > recordedReadings(own ?? [])) return { id: otherId, points: other };
  if (own?.length || (own && other)) return { id, points: own };
  return { id, points: null };
}

interface LiveOptions {
  /** Adds the product to the daily record. Off for crawler-facing reads, where any id can arrive, and for views nobody asked to record. */
  watch?: boolean;
  /** Says when an assistant's visitor added it. */
  via?: 'landing' | null;
  /** Also looks for the record under the product's other listing number. */
  eitherNumber?: boolean;
  /** The saved copy to answer from, in place of asking AliExpress. */
  stored?: SearchProduct | null;
}

export function livePriceCheck(input: unknown, region: string, { watch = true, via = null, eitherNumber = false, stored = null }: LiveOptions = {}): Promise<PriceCheckResult> {
  let recordId: string | null = null;
  return priceCheck(input, region, {
    getProduct: async (id, r) => stored ?? within(getProductsByIds([id], r).then((ps) => ps[0] || null).catch(() => null), 6000, null),
    getHistory: async (id, r) => {
      const read = (n: string) => within(readPriceHistory(n, r), 2000, null);
      const otherId = eitherNumber ? otherListingId(id) : null;
      const [own, other] = await Promise.all([read(id), otherId ? read(otherId) : []]);
      const record = longerRecord(id, own, otherId, other);
      recordId = record.id;
      return record.points;
    },
    recordId: () => recordId,
    watch: watch
      ? (id, r, p) => within(watchProduct(r, { id, volume: p.volume, price: p.price }, 'id', via), 2000, false)
      : undefined,
  });
}
