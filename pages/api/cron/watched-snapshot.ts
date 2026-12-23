import type { NextApiRequest, NextApiResponse } from 'next';
import { asSweep } from '../../../lib/ali-limiter';
import type { SearchProduct } from '../../../lib/aliexpress';
import { markSwept, recordVolumes, watchedDueToday } from '../../../lib/trend-velocity';
import { saveProductCopy, visitedToRenew, watchedWithoutCopy } from '../../../lib/product-copy';
import { chunkIds } from '../../../lib/chunk';
import { sweepWatched } from '../../../lib/watched-sweep';
import { cronRoute } from '../../../lib/cron-lease';
import { db } from '../../../lib/trend-store';
import { recordSwept } from '../../../lib/swept-prices';

const DEADLINE_MS = 240_000;
/** 6,000 products are 300 calls; the run on 2026-12-14 made 400 in 73 seconds. DEADLINE_MS still stops a slow one. */
const MAX_DUE = 6000;
const COPIES_AT_ONCE = 4;
/** Visited pages whose copy is read again in full, per run: 100 calls. */
const MAX_RENEW = 2000;

/** Daily reading for every product a visitor or agent price-checked; the collection sweep only covers our own catalogue. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });

  const started = Date.now();
  const [unpriced, uncopied, visited] = await Promise.all([watchedDueToday(MAX_DUE), watchedWithoutCopy(400), visitedToRenew(MAX_RENEW)]);
  const due = [...new Map([...uncopied, ...unpriced].map((d) => [`${d.region}/${d.id}`, d])).values()];
  const inDue = new Set(due.map((d) => `${d.region}/${d.id}`));
  const renew = visited.filter((d) => !inDue.has(`${d.region}/${d.id}`));
  const inTime = () => Date.now() - started < DEADLINE_MS;
  const saveCopies = async (region: string, products: SearchProduct[]) => {
    for (const some of chunkIds(products, COPIES_AT_ONCE)) await Promise.all(some.map((p) => saveProductCopy(region, p)));
  };

  const run = await asSweep('watched-snapshot', async (sweep) => {
    const counts = await sweepWatched(due, sweep, inTime, {
      save: async (region, products) => {
        await saveCopies(region, products);
        const readable = products.some((p) => p.volume > 0);
        const recorded = await recordVolumes(region, products.map((p) => ({ id: p.id, volume: p.volume, price: p.price })), 'id');
        return !readable || recorded > 0;
      },
      markTried: markSwept,
    });
    // Kept out of the daily record, which decides the pages Google is offered: a view alone does not put a product on it.
    const renewed = await sweepWatched(renew, sweep, inTime, {
      save: async (region, products) => {
        await saveCopies(region, products);
        return recordSwept(db(), region, products);
      },
      markTried: async () => undefined,
    });
    return { ...counts, renewed: renewed.read, calls: sweep.calls, refused: sweep.refused, stopped: sweep.stopped };
  });
  const summary = { due: due.length, ...run, ms: Date.now() - started };
  console.warn('watched-snapshot', JSON.stringify(summary));
  res.status(200).json(summary);
}

export default cronRoute('watched-snapshot', handler);
