import type { NextApiRequest, NextApiResponse } from 'next';
import { getProductsByIds } from '../../../lib/aliexpress';
import { recordVolumes, watchedDueToday } from '../../../lib/trend-velocity';
import { saveProductCopy, watchedWithoutCopy } from '../../../lib/product-copy';

const DEADLINE_MS = 240_000;
const CONCURRENCY = 6;

/** Daily reading for every product a visitor or agent price-checked; the collection sweep only covers our own catalogue. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });

  const started = Date.now();
  const [unpriced, uncopied] = await Promise.all([watchedDueToday(1200), watchedWithoutCopy(400)]);
  const due = [...new Map([...uncopied, ...unpriced].map((d) => [`${d.region}/${d.id}`, d])).values()];
  const batches: Array<{ region: string; ids: string[] }> = [];
  for (const { id, region } of due) {
    const last = batches.find((b) => b.region === region && b.ids.length < 4);
    if (last) last.ids.push(id);
    else batches.push({ region, ids: [id] });
  }

  let recorded = 0;
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < batches.length && Date.now() - started < DEADLINE_MS) {
        const { region, ids } = batches[next++];
        const products = await getProductsByIds(ids, region).catch(() => []);
        await Promise.all(products.map((p) => saveProductCopy(region, p)));
        recorded += await recordVolumes(region, products.map((p) => ({ id: p.id, volume: p.volume, price: p.price })), 'id');
      }
    })
  );
  res.status(200).json({ due: due.length, batches: batches.length, recorded, ms: Date.now() - started });
}
