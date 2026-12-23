import { getOffers, type SearchProduct } from './aliexpress';
import type { Sweep } from './ali-limiter';

/** Below the in-flight cap in lib/aliexpress.ts; live page views share the app key. */
const CONCURRENCY = 5;
/** This many unanswered calls in a row means AliExpress is down for us, so the run stops and the next one resumes. */
const MAX_FAILURES = 12;

/** Reads every batch's offers and hands them to `save`, until time runs out or AliExpress stops answering. */
export async function sweepPrices(
  batches: Array<{ region: string; ids: string[] }>,
  sweep: Sweep,
  inTime: () => boolean,
  save: (region: string, found: SearchProduct[], missing: string[]) => Promise<boolean>
) {
  let next = 0;
  let priced = 0;
  let notSold = 0;
  let unanswered = 0;
  let unrecorded = 0;
  let failuresInARow = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < batches.length && !sweep.stopped && failuresInARow < MAX_FAILURES && inTime()) {
        const { region, ids } = batches[next++];
        const answer = await getOffers(ids, region);
        if (!answer) {
          unanswered++;
          failuresInARow++;
          continue;
        }
        failuresInARow = 0;
        const found = answer.filter((p) => p.price > 0);
        const missing = ids.filter((id) => !found.some((p) => p.id === id));
        if (!(await save(region, found, missing))) unrecorded++;
        priced += found.length;
        notSold += missing.length;
      }
    })
  );
  return { priced, notSold, unanswered, unrecorded, calls: sweep.calls, refused: sweep.refused, stopped: sweep.stopped || (failuresInARow >= MAX_FAILURES && ('unanswered' as const)) };
}
