import type { NextApiRequest, NextApiResponse } from 'next';
import { neon } from '@neondatabase/serverless';
import { ownerOnly } from '../../../lib/admin-session';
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
  SentPicks,
  signalsFor,
} from '../../../lib/picks-mail';
import { getProductCopy } from '../../../lib/product-copy';
import type { CatalogueRow, Seed } from '../../../lib/recommend';
import { cronRoute } from '../../../lib/cron-lease';

const BATCH = 200;
const DEADLINE_MS = 240_000;
/** Refusals that hit every subscriber alike: the run is broken, not the person. */
const RUN_WIDE: string[] = ['no_postal_address', 'not_configured'];

export interface PicksStore {
  /** Due subscribers: one row per address, never mailed or mailed over six days ago, least recently checked first. */
  dueSubscribers(limit: number, now: Date): Promise<PicksSubscriber[]>;
  signals(subs: PicksSubscriber[], now: Date): Promise<RawSignals>;
  markChecked(id: number | string, now: Date): Promise<void>;
  /** Sets picks_sent_at unless another run already did this week; false when it lost. */
  claim(id: number | string, now: Date): Promise<boolean>;
  release(id: number | string, previous: Date | string | null): Promise<void>;
  recordSent(id: number | string, history: SentPicks[]): Promise<void>;
}

export interface PicksDeps {
  openStore: () => Promise<PicksStore | null>;
  catalogue: (region: string) => Promise<CatalogueRow[] | null>;
  copy: (productId: string, region: string) => Promise<Seed | null>;
  hebrewTitles: <T extends { title: string }>(region: string, items: T[], idOf: (i: T) => string) => Promise<T[]>;
  send: (m: MailInput) => Promise<MailResult>;
  deadlineMs?: number;
  owner?: (req: NextApiRequest) => Promise<boolean>;
}

/**
 * Weekly, Thursday 08:00 UTC: up to six products per confirmed, consenting subscriber, picked from
 * what they bought, clicked and saved. `?dry=1` (cron secret, or the owner signed in to the admin)
 * previews without sending or writing. A preview says what people bought, so the admin token alone is refused.
 */
export function createPicksHandler(deps: PicksDeps) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    const secret = process.env.CRON_SECRET;
    const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
    const dry = req.query.dry === '1';
    if (!cron && !(dry && (await (deps.owner ?? ownerOnly)(req)))) return res.status(401).json({ error: 'unauthorized' });
    const store = await deps.openStore();
    if (!store) return res.status(503).json({ error: 'DATABASE_URL not configured' });

    const started = Date.now();
    const now = new Date();
    const subs = await store.dueSubscribers(BATCH, now);
    const raw = await store.signals(subs, now);
    const catalogues = new Map<string, Promise<CatalogueRow[] | null>>();
    const result = {
      ok: true, dry, subscribers: subs.length, sent: 0, failed: 0, left: 0,
      refused: {} as Record<string, number>, skipped: {} as Record<string, number>,
    };
    const previews: unknown[] = [];
    const count = (bucket: Record<string, number>, why: string) => { bucket[why] = (bucket[why] || 0) + 1; };
    const mailed = new Set<string>();
    let runWide: string | null = null;

    for (const [n, sub] of subs.entries()) {
      if (Date.now() - started > (deps.deadlineMs ?? DEADLINE_MS)) { result.left = subs.length - n; break; }
      const address = sub.email.toLowerCase();
      if (mailed.has(address)) { count(result.skipped, 'same_address'); continue; }
      mailed.add(address);
      let claimed = false;
      try {
        const region = sub.region;
        if (!catalogues.has(region)) catalogues.set(region, deps.catalogue(region));
        const catalogue = await catalogues.get(region)!;
        const plan = catalogue ? await planFor(sub, raw, catalogue, deps, now) : null;
        if (!dry) await store.markChecked(sub.id, now);
        if (!catalogue || !plan) { count(result.skipped, catalogue ? 'under_3_picks' : 'no_catalogue'); continue; }
        const mail = buildPicksEmail(region, plan);
        if (dry) {
          previews.push({
            id: sub.id, email: maskEmail(sub.email), region, tier: plan.tier,
            seeds: plan.seeds.map((s) => s.title), picks: plan.items.map((i) => i.title), subject: mail.subject,
          });
          continue;
        }
        if (!(await store.claim(sub.id, now))) { count(result.skipped, 'sent_by_another_run'); continue; }
        claimed = true;
        const sent = await deps.send({ to: sub, kind: 'marketing', ...mail });
        if (sent.ok === true) {
          claimed = false;
          result.sent++;
          await store.recordSent(sub.id, nextHistory(sub.picks_sent_ids, plan.items.map((i) => i.productId), now));
          continue;
        }
        await store.release(sub.id, sub.picks_sent_at);
        claimed = false;
        if (sent.reason === 'send_failed') result.failed++;
        else if (RUN_WIDE.includes(sent.reason)) { runWide = sent.reason; count(result.refused, sent.reason); break; }
        else count(result.skipped, sent.reason);
      } catch (err) {
        result.failed++;
        console.error(`[PERSONAL-PICKS] subscriber ${sub.id}:`, err);
        if (claimed) await store.release(sub.id, sub.picks_sent_at).catch(() => undefined);
      }
    }

    result.ok = result.failed === 0 && !runWide;
    if (!result.ok) console.error('[PERSONAL-PICKS]', JSON.stringify(result));
    res.setHeader('Cache-Control', 'no-store');
    const body = { ...result, ...(runWide ? { error: runWide } : {}), ...(dry ? { previews } : {}) };
    return res.status(runWide ? 503 : result.failed ? 500 : 200).json(body);
  };
}

async function planFor(sub: PicksSubscriber, raw: RawSignals, catalogue: CatalogueRow[], deps: PicksDeps, now: Date) {
  const { signals, exclude } = signalsFor(sub, raw);
  const inCatalogue = new Set(catalogue.map((r) => r.product_id));
  const copies = new Map<string, Seed>();
  for (const s of signals.slice(0, MAX_SEEDS)) {
    if (inCatalogue.has(s.productId)) continue;
    const c = await deps.copy(s.productId, sub.region).catch(() => null);
    if (c) copies.set(s.productId, c);
  }
  const plan = planPicks(signals, catalogue, copies, {
    exclude: [...exclude, ...recentlySent(sub.picks_sent_ids, now)],
    spreadKey: `${sub.region}:${Math.floor(now.getTime() / (7 * 86_400_000))}`,
    now,
  });
  if (!plan) return null;
  plan.items = await deps.hebrewTitles(sub.region, plan.items, (i) => i.productId);
  plan.seeds = await deps.hebrewTitles(sub.region, plan.seeds, (s) => s.id);
  return plan;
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
    async dueSubscribers(limit, now) {
      return (await sql`
        SELECT * FROM (
          SELECT DISTINCT ON (lower(n.email))
                 n.id, n.email, n.region, n.country, n.subscribed_at, n.consent_at, n.confirmed_at, n.unsubscribed_at,
                 n.confirm_sent_at, n.distinct_id, n.wishlist_ids, n.picks_sent_at, n.picks_checked_at, n.picks_sent_ids,
                 (SELECT count(DISTINCT lower(o.email)) FROM shopli_newsletter o
                  WHERE o.distinct_id = n.distinct_id AND o.unsubscribed_at IS NULL) AS distinct_owners
          FROM shopli_newsletter n
          WHERE n.consent_at IS NOT NULL AND n.confirmed_at IS NOT NULL AND n.unsubscribed_at IS NULL
          ORDER BY lower(n.email), n.subscribed_at DESC, n.id DESC
        ) one_per_address
        WHERE picks_sent_at IS NULL OR picks_sent_at < ${now}::timestamptz - interval '6 days'
        ORDER BY picks_checked_at NULLS FIRST, id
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
          SELECT lower(email) AS email, region, product_id
          FROM shopli_price_watch
          WHERE lower(email) = ANY(${emails}::text[])`, 'price watch'),
      ]);
      return { orders, clicks, watch };
    },
    async markChecked(id, now) {
      await sql`UPDATE shopli_newsletter SET picks_checked_at = ${now} WHERE id = ${id}`;
    },
    async claim(id, now) {
      const won = await sql`
        UPDATE shopli_newsletter SET picks_sent_at = ${now}
        WHERE id = ${id} AND (picks_sent_at IS NULL OR picks_sent_at < ${now}::timestamptz - interval '6 days')
        RETURNING id`;
      return (won as unknown[]).length > 0;
    },
    async release(id, previous) {
      await sql`UPDATE shopli_newsletter SET picks_sent_at = ${previous ? new Date(previous) : null} WHERE id = ${id}`;
    },
    async recordSent(id, history) {
      await sql`UPDATE shopli_newsletter SET picks_sent_ids = ${JSON.stringify(history)}::jsonb WHERE id = ${id}`;
    },
  };
}

export default cronRoute('personal-picks', createPicksHandler({
  openStore: openPicksStore,
  catalogue: (region) => getRecommendationCatalogue(region, { capMs: 20_000 }),
  copy: async (id, region) => {
    const p = await getProductCopy(id, region);
    return p ? { id: p.id, title: p.title, price: p.price, currency: p.currency, categoryPath: (p as { categoryPath?: string }).categoryPath } : null;
  },
  hebrewTitles: (region, items, idOf) => withHebrewTitles(region, items, idOf),
  send: (m) => sendMail(m),
}));
