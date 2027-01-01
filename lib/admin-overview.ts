import { ensureOrdersTable, loadEarningsRows, loadSyncStatus, summarizeEarnings } from './affiliate-orders';
import { ensureClicksTable } from './click-log';
import { ensureNewsletterTable } from './newsletter';

/** Copied links opened by scripts, and our own live tests. Neither is a shopper. */
export const NOT_SHOPPERS = ['offsite_direct', 'offsite_tryshopli.com', 'offsite_www.tryshopli.com', 'selftest'];
export const CHART_DAYS = 30;
/** The hourly order sync has missed a few runs in a row. */
export const SYNC_LATE_HOURS = 6;

export interface DayCount { day: string; clicks: number }
export interface ListRow { label: string; clicks: number; href?: string }

export interface AdminOverview {
  readAt: string;
  clicks: {
    /** One entry per UTC day, oldest first, quiet days included. */
    days: DayCount[];
    last7: number;
    /** Null while the log is too young to hold the 7 days before. */
    prior7: number | null;
    last30: number;
    shared7: number;
    since: string | null;
  };
  topProducts: ListRow[];
  topCountries: ListRow[];
  orders: {
    windows: Array<{ days: number; currencies: Array<{ currency: string; orders: number; gmvCents: number; commissionCents: number; invalid: number }> }>;
    lastSyncOk: string | null;
  };
  assistants: { last7: number; bySource: Array<{ source: string; n: number }> };
  signups: { total: number; active: number; waiting: number; unsubscribed: number; new7: number };
  alerts: { products: number; emailed: number };
  attention: string[];
}

/** A table made by a job that has not run yet is empty, not broken. */
const noTable = (e: any): any[] => {
  if (e?.code === '42P01') return [];
  throw e;
};

const DAY = 86400000;
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Fills the days nobody clicked, so a gap in the chart is a real zero. */
export function padDays(rows: Array<{ day: string; n: unknown }>, count: number, now: number): DayCount[] {
  const byDay = new Map(rows.map((r) => [r.day, Number(r.n)]));
  return Array.from({ length: count }, (_, i) => {
    const day = dayOf(now - (count - 1 - i) * DAY);
    return { day, clicks: byDay.get(day) ?? 0 };
  });
}

export function attentionFor(sync: { lastRun: { ok: boolean } | null; lastOkAt: string | null }, now: number): string[] {
  const out: string[] = [];
  if (!sync.lastOkAt) out.push('The AliExpress order sync has never finished, so orders and commission are missing.');
  else if (now - new Date(sync.lastOkAt).getTime() > SYNC_LATE_HOURS * 3600000) out.push(`The AliExpress order sync last worked at ${new Date(sync.lastOkAt).toISOString().slice(0, 16).replace('T', ' ')} UTC, so orders and commission may be out of date.`);
  else if (sync.lastRun && !sync.lastRun.ok) out.push('The newest AliExpress order sync failed. The one before it worked.');
  return out;
}

export async function loadOverview(sql: any, now = Date.now()): Promise<AdminOverview> {
  await Promise.all([ensureClicksTable(sql), ensureOrdersTable(sql), ensureNewsletterTable(sql)]);
  const at = new Date(now).toISOString();
  const [days, [totals], products, countries, orderRows, sync, assistants, [signups], [watching], [emails]] = await Promise.all([
    sql`
      SELECT to_char(clicked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*) AS n FROM affiliate_clicks
      WHERE clicked_at > ${at}::timestamptz - make_interval(days => ${CHART_DAYS}) AND COALESCE(placement, '') <> ALL(${NOT_SHOPPERS}::text[])
        AND COALESCE(placement, '') NOT LIKE 'offsite%'
      GROUP BY 1`,
    sql`
      SELECT count(*) FILTER (WHERE NOT shared AND clicked_at > ${at}::timestamptz - interval '7 days') AS last7,
             count(*) FILTER (WHERE NOT shared AND clicked_at <= ${at}::timestamptz - interval '7 days' AND clicked_at > ${at}::timestamptz - interval '14 days') AS prior7,
             count(*) FILTER (WHERE shared AND clicked_at > ${at}::timestamptz - interval '7 days') AS shared7,
             min(clicked_at) AS since
      FROM (SELECT clicked_at, COALESCE(placement, '') LIKE 'offsite%' AS shared FROM affiliate_clicks
            WHERE COALESCE(placement, '') <> ALL(${NOT_SHOPPERS}::text[])) c`,
    sql`
      SELECT t.product_id, t.n, COALESCE(c.region, 'eu') AS region, c.title FROM (
        SELECT product_id, count(*) AS n FROM affiliate_clicks
        WHERE clicked_at > ${at}::timestamptz - interval '7 days' AND COALESCE(placement, '') <> ALL(${NOT_SHOPPERS}::text[])
          AND COALESCE(placement, '') NOT LIKE 'offsite%'
        GROUP BY product_id ORDER BY n DESC, product_id LIMIT 8) t
      LEFT JOIN LATERAL (SELECT region, body->>'title' AS title FROM product_copies WHERE product_id = t.product_id ORDER BY saved_at DESC LIMIT 1) c ON true
      ORDER BY t.n DESC, t.product_id`,
    sql`
      SELECT country, count(*) AS n FROM affiliate_clicks
      WHERE clicked_at > ${at}::timestamptz - interval '7 days' AND COALESCE(placement, '') <> ALL(${NOT_SHOPPERS}::text[])
        AND COALESCE(placement, '') NOT LIKE 'offsite%'
      GROUP BY country ORDER BY n DESC, country LIMIT 8`,
    loadEarningsRows(sql, 30),
    loadSyncStatus(sql),
    sql`SELECT source, sum(n) AS n FROM assistant_landings WHERE landed_on > ${at.slice(0, 10)}::date - 7 GROUP BY source ORDER BY 2 DESC`.catch(noTable),
    sql`
      SELECT count(*) AS total,
             count(*) FILTER (WHERE unsubscribed_at IS NULL AND confirmed_at IS NOT NULL) AS active,
             count(*) FILTER (WHERE unsubscribed_at IS NULL AND confirmed_at IS NULL) AS waiting,
             count(unsubscribed_at) AS unsubscribed,
             count(*) FILTER (WHERE subscribed_at > ${at}::timestamptz - interval '7 days') AS new7
      FROM shopli_newsletter`,
    sql`
      SELECT COALESCE(sum(jsonb_array_length(wishlist_ids)), 0) AS products FROM shopli_newsletter
      WHERE jsonb_typeof(wishlist_ids) = 'array' AND confirmed_at IS NOT NULL AND unsubscribed_at IS NULL`,
    sql`SELECT count(alerted_at) AS emailed FROM shopli_price_watch`.catch(noTable),
  ]);
  const since = totals.since ? new Date(totals.since) : null;
  const chart = padDays(days, CHART_DAYS, now);
  return {
    readAt: at,
    clicks: {
      days: chart,
      last7: Number(totals.last7),
      prior7: since && since.getTime() <= now - 14 * DAY ? Number(totals.prior7) : null,
      last30: chart.reduce((a, d) => a + d.clicks, 0),
      shared7: Number(totals.shared7),
      since: since?.toISOString() ?? null,
    },
    topProducts: products.map((p: any) => ({ label: p.title || p.product_id, clicks: Number(p.n), href: `/${p.region}/product/${p.product_id}` })),
    topCountries: countries.map((c: any) => ({ label: c.country || 'Not known', clicks: Number(c.n) })),
    orders: {
      windows: [7, 30].map((d) => ({
        days: d,
        currencies: summarizeEarnings(orderRows, d, new Date(now)).map((s) => ({ currency: s.currency, orders: s.total.orders, gmvCents: s.total.gmvCents, commissionCents: s.total.commissionCents, invalid: s.invalid })),
      })),
      lastSyncOk: sync.lastOkAt ? new Date(sync.lastOkAt).toISOString() : null,
    },
    assistants: { last7: assistants.reduce((a: number, r: any) => a + Number(r.n), 0), bySource: assistants.map((r: any) => ({ source: r.source, n: Number(r.n) })) },
    signups: { total: Number(signups.total), active: Number(signups.active), waiting: Number(signups.waiting), unsubscribed: Number(signups.unsubscribed), new7: Number(signups.new7) },
    alerts: { products: Number(watching.products), emailed: Number(emails?.emailed ?? 0) },
    attention: attentionFor(sync, now),
  };
}
