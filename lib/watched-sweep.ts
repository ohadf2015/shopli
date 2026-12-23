import { getProductsByIds, OFFERS_PER_CALL, QUERY_IDS_PER_CALL, type SearchProduct } from './aliexpress';
import type { Sweep } from './ali-limiter';
import { batchByRegion, type DueProduct } from './price-refresh';

const CONCURRENCY = 6;

export interface WatchedStore {
  /** Keeps the readings. False when they could not be stored. */
  save: (region: string, products: SearchProduct[]) => Promise<boolean>;
  /** Marks products as asked about today, which takes them off today's list. */
  markTried: (region: string, ids: string[]) => Promise<void>;
}

/**
 * Reads every due product once. What a full call leaves out is asked for again a few at a time, where the
 * lookup can fall back to a second API method. A product with no answer, or whose reading was not stored, stays due.
 */
export async function sweepWatched(due: DueProduct[], sweep: Pick<Sweep, 'stopped'>, inTime: () => boolean, store: WatchedStore, perCall = OFFERS_PER_CALL) {
  const counts = { read: 0, missing: 0, unanswered: 0, unstored: 0, left: due.length };
  const leftOut: DueProduct[] = [];

  const read = async (batches: Array<{ region: string; ids: string[] }>) => {
    let next = 0;
    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
      while (next < batches.length && !sweep.stopped && inTime()) {
        const { region, ids } = batches[next++];
        const products = await getProductsByIds(ids, region, { throwOnFailure: true, atMost: perCall }).catch(() => null);
        if (!products) {
          counts.unanswered += ids.length;
          continue;
        }
        const found = new Set<string>(products.map((p) => p.id));
        const absent = ids.filter((id) => !found.has(id));
        const askAgain: boolean = ids.length > QUERY_IDS_PER_CALL;
        if (askAgain) leftOut.push(...absent.map((id) => ({ id, region })));
        else counts.missing += absent.length;
        if (!(await store.save(region, products))) {
          counts.unstored += products.length;
          continue;
        }
        counts.read += products.length;
        const settled = askAgain ? [...found] : ids;
        await store.markTried(region, settled);
        counts.left -= settled.length;
      }
    }));
  };

  await read(batchByRegion(due, perCall));
  await read(batchByRegion(leftOut, QUERY_IDS_PER_CALL));
  return counts;
}
