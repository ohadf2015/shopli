import type { NextApiRequest, NextApiResponse } from 'next';
import { neon } from '@neondatabase/serverless';
import { getProductsByIds } from '../../../lib/aliexpress';
import { sendMail } from '../../../lib/mail';
import { sendServerEvents, type ServerEvent } from '../../../lib/offsite-click';
import { ensureNewsletterTable } from '../../../lib/newsletter';
import {
  createNeonWatchStore,
  ensureWatchTable,
  FetchedPrice,
  priceDropEvents,
  runPriceDropAlerts,
  WatchStore,
} from '../../../lib/price-watch';

/**
 * Daily price-drop alert cron — fulfills the wishlist page's "get notified
 * when prices drop on your saved items" promise. Reads
 * shopli_newsletter.wishlist_ids (captured since PR #32), re-fetches current
 * prices via the region-aware AliExpress client, snapshots baselines into
 * shopli_price_watch on first sight, and sends ONE digest email per
 * subscriber when any saved item drops >=10% below its baseline (7-day
 * re-alert cooldown per item; baseline re-anchors at the alert price so a
 * permanently-cheaper item does not spam weekly).
 *
 * Wired to Vercel Cron (see vercel.json), same CRON_SECRET bearer contract as
 * the other crons. Also runnable by hand:
 *   curl -H "Authorization: Bearer $CRON_SECRET" \
 *     "https://www.tryshopli.com/api/cron/price-drop?dry=1"
 *
 * ?dry=1 detects and counts without sending or touching alerted_at.
 * ?limit=N caps subscribers processed this run (default 200).
 *
 * Sending goes through lib/mail.ts. If Resend is not configured the endpoint
 * 503s; if any send fails it answers 500 so the failed cron is visible.
 *
 * Every real run reports price_drop_run (and one price_alert_sent per digest)
 * to analytics, so a day without price_drop_run means the check did not run.
 */

const DEADLINE_MS = 240_000;

export interface PriceDropHandlerDeps {
  openStore: (dbUrl: string) => Promise<WatchStore>;
  fetchPrices: (ids: string[], region: string) => Promise<FetchedPrice[]>;
  report?: (events: ServerEvent[]) => Promise<boolean>;
}

const defaultDeps: PriceDropHandlerDeps = {
  openStore: async (dbUrl) => {
    const sql = neon(dbUrl);
    await ensureNewsletterTable(sql);
    await ensureWatchTable(sql);
    return createNeonWatchStore(sql);
  },
  fetchPrices: async (ids, region) => {
    const products = await getProductsByIds(ids, region);
    return products.map((p) => ({ id: p.id, title: p.title, price: p.price, currency: p.currency, imageUrl: p.imageUrl }));
  },
};

export function createPriceDropHandler(deps: PriceDropHandlerDeps) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    const secret = process.env.CRON_SECRET;
    if (!secret) return res.status(503).json({ error: 'CRON_SECRET not configured' });
    if (req.headers.authorization !== `Bearer ${secret}`) {
      return res.status(401).json({ error: 'unauthorized' });
    }
    const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
    if (!dbUrl) return res.status(503).json({ error: 'DATABASE_URL not configured' });
    if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
      return res.status(503).json({ error: 'RESEND_API_KEY/RESEND_FROM_EMAIL not configured' });
    }

    const dry = req.query.dry === '1' || req.query.dry === 'true';
    const limit = Math.max(1, Math.min(1000, parseInt(String(req.query.limit || '200'), 10) || 200));

    const result = await runPriceDropAlerts(await deps.openStore(dbUrl), {
      fetchPrices: deps.fetchPrices,
      sendEmail: (to, subject, html, text) => sendMail({ to, kind: 'alert', subject, html, text }),
      dryRun: dry,
      limit,
      deadlineMs: DEADLINE_MS,
    });

    if (!dry && deps.report) await deps.report(priceDropEvents(result));

    res.setHeader('Cache-Control', 'no-store');
    const { alerts, ...summary } = result;
    return res.status(result.sendFailures ? 500 : 200).json({ ...summary, alertsSent: alerts.length });
  };
}

export default createPriceDropHandler(defaultDeps);
