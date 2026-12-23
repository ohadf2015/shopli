import type { NextApiRequest, NextApiResponse } from 'next';
import { configuredFeeds } from '../../../lib/stores';
import { createFeedReader, type FeedOffer } from '../../../lib/store-feed';
import { pruneOffers, saveOffers } from '../../../lib/store-offers';
import { ensureStoreSearch } from '../../../lib/store-search';
import { cronRoute } from '../../../lib/cron-lease';

const DEADLINE_MS = 270_000;
const BATCH = 500;
/** Per feed: enough to cover the categories that sell without filling the database with a whole catalogue. */
const MAX_OFFERS = 150_000;

/** A body that may be gzipped (Awin serves .csv.gz) as a stream of text. */
async function textStream(body: ReadableStream<Uint8Array>): Promise<ReadableStream<string>> {
  const reader = body.getReader();
  const first = await reader.read();
  const head = first.value;
  const restored = new ReadableStream<Uint8Array>({
    start(controller) {
      if (head) controller.enqueue(head);
      if (first.done) controller.close();
    },
    async pull(controller) {
      const { value, done } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
  const gzipped = !!head && head[0] === 0x1f && head[1] === 0x8b;
  const bytes = gzipped ? restored.pipeThrough(new DecompressionStream('gzip') as any) : restored;
  return (bytes as ReadableStream<Uint8Array>).pipeThrough(new TextDecoderStream() as any) as ReadableStream<string>;
}

/** Nightly import of every configured store feed into store_offers. Does nothing until a feed is set. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'unauthorized' });

  const feeds = configuredFeeds();
  if (!feeds.length) return res.status(200).json({ feeds: 0, note: 'no store feed configured' });

  const started = Date.now();
  await ensureStoreSearch();
  const results: Array<Record<string, unknown>> = [];
  for (const [n, feed] of feeds.entries()) {
    const budget = (DEADLINE_MS - (Date.now() - started)) / (feeds.length - n);
    const until = Date.now() + budget;
    let saved = 0;
    let pending: FeedOffer[] = [];
    let complete = false;
    let summary: ReturnType<ReturnType<typeof createFeedReader>['end']> | null = null;
    try {
      const resp = await fetch(feed.url, { headers: { 'User-Agent': 'ShopliFeedImport/1.0' } });
      if (!resp.ok || !resp.body) throw new Error(`HTTP ${resp.status}`);
      const reader = createFeedReader((o) => {
        pending.push(o);
        return saved + pending.length < MAX_OFFERS;
      });
      const text = (await textStream(resp.body as any)).getReader();
      while (true) {
        const { value, done } = await text.read();
        if (done) {
          complete = true;
          break;
        }
        reader.push(value);
        if (pending.length >= BATCH) {
          const batch = pending;
          pending = [];
          saved += await saveOffers(feed.store, feed.region, batch);
        }
        if (reader.stopped || Date.now() > until) {
          await text.cancel().catch(() => {});
          break;
        }
      }
      summary = reader.end();
      if (pending.length) saved += await saveOffers(feed.store, feed.region, pending);
      // Only a feed read to the end tells us which offers are gone.
      if (complete) await pruneOffers(feed.store, feed.region);
      results.push({ store: feed.store, region: feed.region, saved, rows: summary.rows, complete, columns: Object.keys(summary.columns) });
    } catch (e) {
      results.push({ store: feed.store, region: feed.region, saved, error: String(e).slice(0, 200) });
    }
  }
  res.status(200).json({ feeds: feeds.length, results, ms: Date.now() - started });
}

export default cronRoute('store-feeds', handler);
