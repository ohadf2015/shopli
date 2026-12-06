import type { NextApiRequest, NextApiResponse } from 'next';
import { neon } from '@neondatabase/serverless';
import { authorized } from '../../../lib/admin-auth';
import { getRecommendationCatalogue } from '../../../lib/feed-store';
import { withHebrewTitles } from '../../../lib/hebrew-titles';
import { MailInput, MailResult, sendMail } from '../../../lib/mail';
import { ensureNewsletterTable } from '../../../lib/newsletter';
import {
  buildPicksEmail,
  CLICK_DAYS,
  maskEmail,
  MAX_SEEDS,
  nextHistory,
  PicksSubscriber,
  planPicks,
  RawSignals,
  recentlySent,
  RESEND_GAP_MS,
  SentPicks,
  signalsFor,
} from '../../../lib/picks-mail';
import { getProductCopy } from '../../../lib/product-copy';
import type { CatalogueRow, Seed } from '../../../lib/recommend';

const BATCH = 200;

export interface PicksStore {
  dueSubscribers(limit: number): Promise<PicksSubscriber[]>;
  signals(subs: PicksSubscriber[], now: Date): Promise<RawSignals>;
  markSent(id: number | string, history: SentPicks[], now: Date): Promise<void>;
}

export interface PicksDeps {
  openStore: () => Promise<PicksStore | null>;
  catalogue: (region: string) => Promise<CatalogueRow[] | null>;
  copy: (productId: string, region: string) => Promise<Seed | null>;
  hebrewTitles: <T extends { title: string }>(region: string, items: T[], idOf: (i: T) => string) => Promise<T[]>;
  send: (m: MailInput) => Promise<MailResult>;
}

/**
 * Weekly, Thursday 08:00 UTC: up to six products per confirmed, consenting subscriber, picked from
 * what they bought, clicked and saved. `?dry=1` (cron secret or x-admin-token) previews without
 * sending or writing.
 */
export function createPicksHandler(deps: PicksDeps) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    const secret = process.env.CRON_SECRET;
    const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
    const dry = req.query.dry === '1';
    if (!cron && !(dry && authorized(req))) return res.status(401).json({ error: 'unauthorized' });
    const store = await deps.openStore();
    if (!store) return res.status(503).json({ error: 'DATABASE_URL not configured' });

    const now = new Date();
    const subs = await store.dueSubscribers(BATCH);
    const raw = await store.signals(subs, now);
    const catalogues = new Map<string, Promise<CatalogueRow[] | null>>();
    const result = { ok: true, dry, subscribers: subs.length, sent: 0, failed: 0, refused: {} as Record<string, number>, skipped: {} as Record<string, number> };
    const previews: unknown[] = [];
    const skip = (why: string) => { result.skipped[why] = (result.skipped[why] || 0) + 1; };

    for (const sub of subs) {
      if (sub.picks_sent_at && now.getTime() - new Date(sub.picks_sent_at).getTime() < RESEND_GAP_MS) { skip('sent_this_week'); continue; }
      const region = sub.region;
      if (!catalogues.has(region)) catalogues.set(region, deps.catalogue(region));
      const catalogue = await catalogues.get(region)!;
      if (!catalogue) { skip('no_catalogue'); continue; }

      const { signals, exclude } = signalsFor(sub, raw);
      const inCatalogue = new Set(catalogue.map((r) => r.product_id));
      const copies = new Map<string, Seed>();
      for (const s of signals.slice(0, MAX_SEEDS)) {
        if (inCatalogue.has(s.productId)) continue;
        const c = await deps.copy(s.productId, region).catch(() => null);
        if (c) copies.set(s.productId, c);
      }
      const plan = planPicks(signals, catalogue, copies, {
        exclude: [...exclude, ...recentlySent(sub.picks_sent_ids, now)],
        spreadKey: `${region}:${Math.floor(now.getTime() / (7 * 86_400_000))}`,
        now,
      });
      if (!plan) { skip('under_3_picks'); continue; }
      plan.items = await deps.hebrewTitles(region, plan.items, (i) => i.productId);
      plan.seeds = await deps.hebrewTitles(region, plan.seeds, (s) => s.id);
      const mail = buildPicksEmail(region, plan);

      if (dry) {
        previews.push({
          id: sub.id,
          email: maskEmail(sub.email),
          region,
          tier: plan.tier,
          seeds: plan.seeds.map((s) => s.title),
          picks: plan.items.map((i) => i.title),
          subject: mail.subject,
        });
        continue;
      }
      const sent = await deps.send({ to: sub, kind: 'marketing', ...mail });
      if (sent.ok === true) {
        result.sent++;
        await store.markSent(sub.id, nextHistory(sub.picks_sent_ids, plan.items.map((i) => i.productId), now), now);
      } else if (sent.reason === 'send_failed') {
        result.failed++;
      } else {
        result.refused[sent.reason] = (result.refused[sent.reason] || 0) + 1;
      }
    }

    result.ok = result.failed === 0;
    if (!result.ok) console.error('[PERSONAL-PICKS]', JSON.stringify(result));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.ok ? 200 : 500).json(dry ? { ...result, previews } : result);
  };
}

export async function openPicksStore(): Promise<PicksStore | null> {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  const sql = neon(url);
  await ensureNewsletterTable(sql);
  // A table that does not exist yet means no signal of that kind, not a failed run.
  const rows = (p: Promise<unknown>, what: string) =>
    p.catch((e) => { console.warn(`[PERSONAL-PICKS] ${what} not read`, String(e).slice(0, 200)); return []; }) as Promise<any[]>;
  return {
    async dueSubscribers(limit) {
      return (await sql`
        SELECT id, email, region, country, subscribed_at, consent_at, confirmed_at, unsubscribed_at, confirm_sent_at,
               distinct_id, wishlist_ids, picks_sent_at, picks_sent_ids
        FROM shopli_newsletter
        WHERE consent_at IS NOT NULL AND confirmed_at IS NOT NULL AND unsubscribed_at IS NULL
        ORDER BY picks_sent_at NULLS FIRST, id
        LIMIT ${limit}`) as PicksSubscriber[];
    },
    async signals(subs, now) {
      const ids = [...new Set(subs.map((s) => s.distinct_id).filter(Boolean))] as string[];
      const emails = [...new Set(subs.map((s) => s.email.toLowerCase()))];
      const since = new Date(now.getTime() - CLICK_DAYS * 86_400_000);
      const [orders, clicks, watch] = await Promise.all([
        ids.length ? rows(sql`
          SELECT click_distinct_id AS distinct_id, product_id, created_at, click_path, click_placement
          FROM affiliate_orders
          WHERE click_distinct_id = ANY(${ids}::text[]) AND status <> 'Invalid'`, 'orders') : [],
        ids.length ? rows(sql`
          SELECT distinct_id, product_id, max(clicked_at) AS at
          FROM affiliate_clicks
          WHERE distinct_id = ANY(${ids}::text[]) AND clicked_at > ${since} AND placement IS DISTINCT FROM 'selftest'
          GROUP BY distinct_id, product_id`, 'clicks') : [],
        rows(sql`
          SELECT lower(email) AS email, product_id
          FROM shopli_price_watch
          WHERE lower(email) = ANY(${emails}::text[])`, 'price watch'),
      ]);
      return { orders, clicks, watch };
    },
    async markSent(id, history, now) {
      await sql`UPDATE shopli_newsletter SET picks_sent_at = ${now}, picks_sent_ids = ${JSON.stringify(history)}::jsonb WHERE id = ${id}`;
    },
  };
}

export default createPicksHandler({
  openStore: openPicksStore,
  catalogue: (region) => getRecommendationCatalogue(region, { capMs: 20_000 }),
  copy: async (id, region) => {
    const p = await getProductCopy(id, region);
    return p ? { id: p.id, title: p.title, price: p.price, currency: p.currency, categoryPath: (p as { categoryPath?: string }).categoryPath } : null;
  },
  hebrewTitles: (region, items, idOf) => withHebrewTitles(region, items, idOf),
  send: (m) => sendMail(m),
});
