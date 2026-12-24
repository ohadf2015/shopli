import { readMark } from './click-id';
import { callAffiliateApi } from './aliexpress';
import { ensureClicksTable, type Click } from './click-log';
import { sendServerEvents, type ServerEvent } from './offsite-click';

export type { Click };

export const ORDER_STATUSES = ['Payment Completed', 'Buyer Confirmed Receipt', 'Completed Settlement', 'Invalid'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** order.list rejects spans over 180 days; settlement lands ~70 days after the order. */
export const SYNC_WINDOW_DAYS = 175;
/**
 * Orders show up in order.list within a few hours of being placed, so the hourly run reads
 * only the last few days: one page per status. The daily run still reads the whole window
 * and catches orders moving on to confirmed, settled or invalid.
 */
export const RECENT_WINDOW_DAYS = 3;
const PAGE_SIZE = 50;
const MAX_PAGES = 40;
/** Order timestamps from the affiliate API are US Pacific wall-clock time. */
const AE_TZ = 'America/Los_Angeles';
export const CLICK_LOOKBACK_DAYS = 7;
/** How long before an order a click on another product still counts as the likely source. */
export const SAME_COUNTRY_HOURS = 48;
export const SAME_COUNTRY = 'same_country';

export interface AffiliateOrder {
  subOrderId: string;
  orderId: string;
  status: string;
  effectDetailStatus: string | null;
  productId: string;
  productTitle: string;
  productCount: number;
  currency: string;
  paidCents: number;
  finishedCents: number | null;
  commissionPaidCents: number;
  commissionFinishedCents: number | null;
  commissionRateBp: number | null;
  shipToCountry: string;
  trackingId: string;
  orderType: string;
  orderPlatform: string;
  isNewBuyer: boolean | null;
  createdAt: string;
  paidAt: string | null;
  finishedAt: string | null;
  settledAt: string | null;
  raw: Record<string, unknown>;
}

function wallTimeAsUtc(ms: number, tz: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(ms)).map((p) => [p.type, p.value])
  );
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
}

/** "2026-11-28 04:45:57" (Pacific) -> ISO UTC; null for anything else. */
export function aeTimeToIso(s: unknown, tz = AE_TZ): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  let utc = wall - (wallTimeAsUtc(wall, tz) - wall);
  utc = wall - (wallTimeAsUtc(utc, tz) - utc);
  return new Date(utc).toISOString();
}

/** ISO/Date -> "YYYY-MM-DD HH:mm:ss" in Pacific time, the format order.list takes. */
export function toAeTime(d: Date, tz = AE_TZ): string {
  return new Date(wallTimeAsUtc(d.getTime(), tz)).toISOString().slice(0, 19).replace('T', ' ');
}

function cents(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}

/** "7.00%" -> 700 basis points. */
export function rateToBp(v: unknown): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*%?\s*$/.exec(String(v ?? ''));
  return m ? Math.round(parseFloat(m[1]) * 100) : null;
}

function id(v: unknown): string {
  if (typeof v === 'number' && !Number.isSafeInteger(v)) throw new Error(`order id ${v} lost precision in JSON`);
  return String(v ?? '').trim();
}

export function mapOrder(r: any): AffiliateOrder | null {
  const subOrderId = id(r?.sub_order_id ?? r?.order_number);
  const createdAt = aeTimeToIso(r?.created_time);
  if (!subOrderId || !createdAt) return null;
  return {
    subOrderId,
    orderId: id(r.order_id ?? r.parent_order_number),
    status: String(r.order_status || ''),
    effectDetailStatus: r.effect_detail_status ? String(r.effect_detail_status) : null,
    productId: id(r.product_id),
    productTitle: String(r.product_title || ''),
    productCount: Number(r.product_count) || 0,
    currency: String(r.settled_currency || 'USD'),
    paidCents: cents(r.paid_amount) ?? 0,
    finishedCents: cents(r.finished_amount),
    commissionPaidCents: cents(r.estimated_paid_commission) ?? 0,
    commissionFinishedCents: cents(r.estimated_finished_commission),
    commissionRateBp: rateToBp(r.commission_rate),
    shipToCountry: String(r.ship_to_country || ''),
    trackingId: String(r.tracking_id || ''),
    orderType: String(r.order_type || ''),
    orderPlatform: String(r.order_platform || ''),
    isNewBuyer: r.is_new_buyer === 'Y' ? true : r.is_new_buyer === 'N' ? false : null,
    createdAt,
    paidAt: aeTimeToIso(r.paid_time),
    finishedAt: aeTimeToIso(r.finished_time),
    settledAt: aeTimeToIso(r.completed_settlement_time),
    raw: r,
  };
}

function statusRank(s: string): number {
  const i = (ORDER_STATUSES as readonly string[]).indexOf(s);
  return i < 0 ? -1 : i;
}

export function mergeOrders(orders: AffiliateOrder[]): AffiliateOrder[] {
  const by = new Map<string, AffiliateOrder>();
  for (const o of orders) {
    const prev = by.get(o.subOrderId);
    if (!prev || statusRank(o.status) >= statusRank(prev.status)) by.set(o.subOrderId, o);
  }
  return [...by.values()];
}

export function expectedCommissionCents(o: Pick<AffiliateOrder, 'status' | 'commissionPaidCents' | 'commissionFinishedCents'>): number {
  if (o.status === 'Invalid') return 0;
  return o.commissionFinishedCents ?? o.commissionPaidCents;
}

type PageResult = { ok: true; rows: any[]; totalPages: number } | { ok: false; error: string };

/** 405 "The result is empty" is the API's zero-rows answer; every other non-200 is a failure. */
export function parseOrderPage(data: any): PageResult {
  const r = data?.aliexpress_affiliate_order_list_response?.resp_result;
  if (!r) {
    const e = data?.error_response;
    return { ok: false, error: e ? `${e.code}: ${e.msg}` : 'no response' };
  }
  const code = Number(r.resp_code);
  if (code === 405) return { ok: true, rows: [], totalPages: 0 };
  if (code !== 200) return { ok: false, error: `${code}: ${r.resp_msg}` };
  const order = r.result?.orders?.order;
  return { ok: true, rows: Array.isArray(order) ? order : order ? [order] : [], totalPages: Number(r.result?.total_page_no) || 1 };
}

type ApiCall = (method: string, params: Record<string, string>) => Promise<any>;

export async function fetchOrders(
  now = new Date(),
  call: ApiCall = callAffiliateApi,
  windowDays = SYNC_WINDOW_DAYS,
  deadline = Infinity,
): Promise<{ orders: AffiliateOrder[]; fetched: Record<string, number>; errors: string[] }> {
  const start = toAeTime(new Date(now.getTime() - windowDays * 86400000));
  const end = toAeTime(new Date(now.getTime() + 86400000));
  const all: AffiliateOrder[] = [];
  const fetched: Record<string, number> = {};
  const errors: string[] = [];
  for (const status of ORDER_STATUSES) {
    fetched[status] = 0;
    for (let page = 1; page <= MAX_PAGES; page++) {
      if (Date.now() > deadline) { errors.push(`${status} p${page}: deadline reached, later pages not read`); break; }
      const data = await call('aliexpress.affiliate.order.list', {
        start_time: start, end_time: end, status, time_type: 'Create Time',
        page_no: String(page), page_size: String(PAGE_SIZE),
      });
      if (data === null) return { orders: [], fetched, errors: ['ALIEXPRESS_APP_KEY/SECRET not configured'] };
      const res = parseOrderPage(data);
      if ('error' in res) { errors.push(`${status} p${page}: ${res.error}`); break; }
      for (const row of res.rows) {
        try {
          const o = mapOrder(row);
          if (o) { all.push(o); fetched[status]++; } else errors.push(`${status}: unmappable row`);
        } catch (e: any) {
          errors.push(`${status}: ${e?.message || e}`);
        }
      }
      if (page >= res.totalPages) break;
      if (page === MAX_PAGES) errors.push(`${status}: ${res.totalPages} pages, only ${MAX_PAGES} read`);
    }
  }
  return { orders: mergeOrders(all), fetched, errors };
}

/** The click named by the mark the order came back with, which holds even when the buyer took another product. */
export function markedClick(o: Pick<AffiliateOrder, 'createdAt' | 'raw'>, clicks: Click[]): Click | null {
  const mark = readMark(o.raw?.custom_parameters);
  if (!mark) return null;
  const t = Date.parse(mark.at);
  if (t > Date.parse(o.createdAt) + 60000) return null;
  const gap = (c: Click) => Math.abs(Date.parse(c.at) - t);
  const logged = clicks.filter((c) => c.productId === mark.productId && gap(c) <= 120000).sort((a, b) => gap(a) - gap(b))[0];
  return logged ?? { productId: mark.productId, at: mark.at, path: mark.region ? `/${mark.region}/product/${mark.productId}` : '', placement: 'click_id' };
}

/** Last Shopli click on the same product in the days before the order. */
export function attributeClick(o: Pick<AffiliateOrder, 'productId' | 'createdAt'>, clicks: Click[]): Click | null {
  const t = Date.parse(o.createdAt);
  let best: Click | null = null;
  for (const c of clicks) {
    if (c.productId !== o.productId) continue;
    const ct = Date.parse(c.at);
    if (ct > t || ct < t - CLICK_LOOKBACK_DAYS * 86400000) continue;
    if (!best || ct > Date.parse(best.at)) best = c;
  }
  return best;
}

/**
 * Items bought in one checkout share a creation second, destination and the
 * buyer-derived last four digits of the order id; the click on one covers the cart.
 */
export function attributeOrders(orders: AffiliateOrder[], clicks: Click[]): Map<string, Click> {
  clicks = clicks.filter((c) => c.placement !== 'selftest');
  const out = new Map<string, Click>();
  const byCheckout = new Map<string, Click>();
  const key = (o: AffiliateOrder) => `${o.createdAt}|${o.shipToCountry}|${o.orderId.slice(-4)}`;
  for (const o of orders) {
    const c = markedClick(o, clicks) ?? attributeClick(o, clicks);
    if (!c) continue;
    out.set(o.subOrderId, c);
    const prev = byCheckout.get(key(o));
    if (!prev || Date.parse(c.at) > Date.parse(prev.at)) byCheckout.set(key(o), c);
  }
  for (const o of orders) {
    const c = byCheckout.get(key(o));
    if (c && !out.has(o.subOrderId)) out.set(o.subOrderId, { ...c, placement: 'same_checkout' });
  }
  // AliExpress pays for whatever the buyer takes after a click, so the product often differs.
  for (const o of orders) {
    if (out.has(o.subOrderId) || !o.shipToCountry) continue;
    const t = Date.parse(o.createdAt);
    let best: Click | null = null;
    for (const c of clicks) {
      const ct = Date.parse(c.at);
      if (c.country !== o.shipToCountry || ct > t || ct < t - SAME_COUNTRY_HOURS * 3600000) continue;
      if (!best || ct > Date.parse(best.at)) best = c;
    }
    if (best) out.set(o.subOrderId, { ...best, placement: SAME_COUNTRY });
  }
  return out;
}

const CLICK_LIMIT = 10000;

/** Newest clicks first, plus when the log began: before that, "no click" is unknown rather than none. */
export async function loadClicks(sql: any): Promise<{ clicks: Click[]; since: string | null; truncated: boolean }> {
  await ensureClicksTable(sql);
  const rows = await sql`
    SELECT product_id, clicked_at, path, placement, country, session_id, distinct_id, gr_id FROM affiliate_clicks
    WHERE clicked_at > now() - make_interval(days => ${SYNC_WINDOW_DAYS + CLICK_LOOKBACK_DAYS})
    ORDER BY clicked_at DESC
    LIMIT ${CLICK_LIMIT}`;
  const [first] = await sql`SELECT min(clicked_at) AS at FROM affiliate_clicks`;
  const iso = (v: string | Date) => new Date(v).toISOString();
  return {
    clicks: rows.map((r: any) => ({
      productId: r.product_id, at: iso(r.clicked_at), path: r.path, placement: r.placement, country: r.country,
      sessionId: r.session_id ?? null, distinctId: r.distinct_id ?? null, grId: r.gr_id ?? null,
    })),
    since: first?.at ? iso(first.at) : null,
    truncated: rows.length >= CLICK_LIMIT,
  };
}

/** Orders whose whole look-back window the click log covers. */
export function lookedUp(orders: AffiliateOrder[], since: string | null): Set<string> {
  const from = since ? Date.parse(since) + CLICK_LOOKBACK_DAYS * 86400000 : Infinity;
  return new Set(orders.filter((o) => Date.parse(o.createdAt) >= from).map((o) => o.subOrderId));
}

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  const { neon } = require('@neondatabase/serverless');
  return neon(url);
}

export async function ensureOrdersTable(sql: any): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS affiliate_orders (
      sub_order_id              TEXT PRIMARY KEY,
      order_id                  TEXT NOT NULL,
      status                    TEXT NOT NULL,
      effect_detail_status      TEXT,
      product_id                TEXT NOT NULL,
      product_title             TEXT NOT NULL DEFAULT '',
      product_count             INTEGER NOT NULL DEFAULT 0,
      currency                  TEXT NOT NULL,
      paid_cents                INTEGER NOT NULL DEFAULT 0,
      finished_cents            INTEGER,
      commission_paid_cents     INTEGER NOT NULL DEFAULT 0,
      commission_finished_cents INTEGER,
      commission_rate_bp        INTEGER,
      ship_to_country           TEXT NOT NULL DEFAULT '',
      tracking_id               TEXT NOT NULL DEFAULT '',
      order_type                TEXT NOT NULL DEFAULT '',
      order_platform            TEXT NOT NULL DEFAULT '',
      is_new_buyer              BOOLEAN,
      created_at                TIMESTAMPTZ NOT NULL,
      paid_at                   TIMESTAMPTZ,
      finished_at               TIMESTAMPTZ,
      settled_at                TIMESTAMPTZ,
      click_at                  TIMESTAMPTZ,
      click_path                TEXT,
      click_placement           TEXT,
      raw                       JSONB NOT NULL,
      first_seen_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`ALTER TABLE affiliate_orders ADD COLUMN IF NOT EXISTS click_checked BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE affiliate_orders
    ADD COLUMN IF NOT EXISTS click_session_id TEXT,
    ADD COLUMN IF NOT EXISTS click_distinct_id TEXT,
    ADD COLUMN IF NOT EXISTS click_gr_id TEXT,
    ADD COLUMN IF NOT EXISTS reported_at TIMESTAMPTZ`;
  await sql`CREATE INDEX IF NOT EXISTS affiliate_orders_created_at ON affiliate_orders (created_at)`;
}

const STATUS_ORDER = ORDER_STATUSES as readonly string[];
const UPSERT_BATCH = 200;

/** Status never moves back down the lifecycle, and a known finished amount is never blanked. */
export async function upsertOrders(
  sql: any,
  orders: AffiliateOrder[],
  clickFor: Map<string, Click>,
  checked: Set<string> = new Set(),
): Promise<number> {
  let written = 0;
  for (let i = 0; i < orders.length; i += UPSERT_BATCH) {
    const b = orders.slice(i, i + UPSERT_BATCH);
    const col = <T>(f: (o: AffiliateOrder) => T) => b.map(f);
    const click = (o: AffiliateOrder) => clickFor.get(o.subOrderId) ?? null;
    await sql`
      INSERT INTO affiliate_orders (
        sub_order_id, order_id, status, effect_detail_status, product_id, product_title, product_count,
        currency, paid_cents, finished_cents, commission_paid_cents, commission_finished_cents, commission_rate_bp,
        ship_to_country, tracking_id, order_type, order_platform, is_new_buyer,
        created_at, paid_at, finished_at, settled_at, click_at, click_path, click_placement, click_checked,
        click_session_id, click_distinct_id, click_gr_id, raw)
      SELECT sub_order_id, order_id, status, effect_detail_status, product_id, product_title, product_count,
        currency, paid_cents, finished_cents, commission_paid_cents, commission_finished_cents, commission_rate_bp,
        ship_to_country, tracking_id, order_type, order_platform, is_new_buyer,
        created_at::timestamptz, paid_at::timestamptz, finished_at::timestamptz, settled_at::timestamptz,
        click_at::timestamptz, click_path, click_placement, click_checked, click_session_id, click_distinct_id, click_gr_id, raw::jsonb
      FROM unnest(
        ${col((o) => o.subOrderId)}::text[], ${col((o) => o.orderId)}::text[], ${col((o) => o.status)}::text[],
        ${col((o) => o.effectDetailStatus)}::text[], ${col((o) => o.productId)}::text[], ${col((o) => o.productTitle)}::text[],
        ${col((o) => o.productCount)}::int[], ${col((o) => o.currency)}::text[], ${col((o) => o.paidCents)}::int[],
        ${col((o) => o.finishedCents)}::int[], ${col((o) => o.commissionPaidCents)}::int[], ${col((o) => o.commissionFinishedCents)}::int[],
        ${col((o) => o.commissionRateBp)}::int[], ${col((o) => o.shipToCountry)}::text[], ${col((o) => o.trackingId)}::text[],
        ${col((o) => o.orderType)}::text[], ${col((o) => o.orderPlatform)}::text[], ${col((o) => o.isNewBuyer)}::boolean[],
        ${col((o) => o.createdAt)}::text[], ${col((o) => o.paidAt)}::text[], ${col((o) => o.finishedAt)}::text[], ${col((o) => o.settledAt)}::text[],
        ${col((o) => click(o)?.at ?? null)}::text[], ${col((o) => click(o)?.path ?? null)}::text[], ${col((o) => click(o)?.placement ?? null)}::text[],
        ${col((o) => checked.has(o.subOrderId))}::boolean[],
        ${col((o) => click(o)?.sessionId ?? null)}::text[], ${col((o) => click(o)?.distinctId ?? null)}::text[], ${col((o) => click(o)?.grId ?? null)}::text[],
        ${col((o) => JSON.stringify(o.raw))}::text[]
      ) AS t(sub_order_id, order_id, status, effect_detail_status, product_id, product_title, product_count,
        currency, paid_cents, finished_cents, commission_paid_cents, commission_finished_cents, commission_rate_bp,
        ship_to_country, tracking_id, order_type, order_platform, is_new_buyer,
        created_at, paid_at, finished_at, settled_at, click_at, click_path, click_placement, click_checked,
        click_session_id, click_distinct_id, click_gr_id, raw)
      ON CONFLICT (sub_order_id) DO UPDATE SET
        order_id = EXCLUDED.order_id,
        status = CASE WHEN COALESCE(array_position(${STATUS_ORDER}::text[], EXCLUDED.status), 0)
                         >= COALESCE(array_position(${STATUS_ORDER}::text[], affiliate_orders.status), 0)
                      THEN EXCLUDED.status ELSE affiliate_orders.status END,
        effect_detail_status = COALESCE(EXCLUDED.effect_detail_status, affiliate_orders.effect_detail_status),
        product_title = EXCLUDED.product_title,
        product_count = EXCLUDED.product_count,
        currency = EXCLUDED.currency,
        paid_cents = EXCLUDED.paid_cents,
        finished_cents = COALESCE(EXCLUDED.finished_cents, affiliate_orders.finished_cents),
        commission_paid_cents = EXCLUDED.commission_paid_cents,
        commission_finished_cents = COALESCE(EXCLUDED.commission_finished_cents, affiliate_orders.commission_finished_cents),
        commission_rate_bp = EXCLUDED.commission_rate_bp,
        ship_to_country = EXCLUDED.ship_to_country,
        tracking_id = EXCLUDED.tracking_id,
        order_type = EXCLUDED.order_type,
        order_platform = EXCLUDED.order_platform,
        is_new_buyer = EXCLUDED.is_new_buyer,
        paid_at = COALESCE(EXCLUDED.paid_at, affiliate_orders.paid_at),
        finished_at = COALESCE(EXCLUDED.finished_at, affiliate_orders.finished_at),
        settled_at = COALESCE(EXCLUDED.settled_at, affiliate_orders.settled_at),
        click_at = COALESCE(EXCLUDED.click_at, affiliate_orders.click_at),
        click_path = COALESCE(EXCLUDED.click_path, affiliate_orders.click_path),
        click_placement = COALESCE(EXCLUDED.click_placement, affiliate_orders.click_placement),
        click_checked = affiliate_orders.click_checked OR EXCLUDED.click_checked,
        click_session_id = COALESCE(affiliate_orders.click_session_id, EXCLUDED.click_session_id),
        click_distinct_id = COALESCE(affiliate_orders.click_distinct_id, EXCLUDED.click_distinct_id),
        click_gr_id = COALESCE(affiliate_orders.click_gr_id, EXCLUDED.click_gr_id),
        raw = EXCLUDED.raw,
        updated_at = now()`;
    written += b.length;
  }
  return written;
}

/** Orders only become events this soon after they were placed; older ones were already reported or predate the event. */
export const REPORT_WINDOW_DAYS = 14;

export interface ReportRow {
  sub_order_id: string;
  status: string;
  product_id: string;
  currency: string;
  paid_cents: number;
  commission_paid_cents: number;
  commission_finished_cents: number | null;
  ship_to_country: string;
  created_at: string | Date;
  click_path: string | null;
  click_placement: string | null;
  click_session_id: string | null;
  click_distinct_id: string | null;
  click_gr_id?: string | null;
}

/** How the order was tied to a Shopli visit: the same product's click, the same checkout, or only the same country. */
export function attributionOf(r: Pick<ReportRow, 'click_path' | 'click_placement'>): 'click' | 'same_checkout' | 'same_country' | 'none' {
  if (r.click_placement === SAME_COUNTRY) return 'same_country';
  if (r.click_placement === 'same_checkout') return 'same_checkout';
  return r.click_path || r.click_placement ? 'click' : 'none';
}

/**
 * affiliate_order_placed for PostHog and Growth Radar. It joins the clicking visitor and their
 * session when the click carried them, so the funnel ends in a sale and the sale opens its recording.
 * value is the estimated commission (what Shopli earns), order_value what the buyer paid.
 */
export function orderEvent(r: ReportRow): ServerEvent {
  const attribution = attributionOf(r);
  const linked = attribution === 'click' || attribution === 'same_checkout';
  const region = r.click_path && /^\/([a-z]{2})\//.exec(r.click_path)?.[1];
  const commission = expectedCommissionCents({
    status: r.status,
    commissionPaidCents: Number(r.commission_paid_cents),
    commissionFinishedCents: r.commission_finished_cents == null ? null : Number(r.commission_finished_cents),
  });
  return {
    event: 'affiliate_order_placed',
    distinctId: (linked && r.click_distinct_id) || `order-${r.sub_order_id}`,
    grDistinctId: (linked && r.click_gr_id) || undefined,
    timestamp: new Date(r.created_at).toISOString(),
    insertId: `order-${r.sub_order_id}`,
    props: {
      product_id: r.product_id,
      value: commission / 100,
      currency: r.currency,
      order_value: Number(r.paid_cents) / 100,
      order_status: r.status,
      ship_to_country: r.ship_to_country || undefined,
      region: region || undefined,
      attribution,
      page: r.click_path || undefined,
      placement: r.click_placement || undefined,
      ...(linked && r.click_session_id ? { $session_id: r.click_session_id } : {}),
    },
  };
}

/** Sends each valid order once, after the sync wrote it. Never throws; returns how many went out. */
export async function reportNewOrders(sql: any, send: (events: ServerEvent[]) => Promise<boolean> = sendServerEvents): Promise<number> {
  const rows: ReportRow[] = await sql`
    SELECT sub_order_id, status, product_id, currency, paid_cents, commission_paid_cents, commission_finished_cents,
           ship_to_country, created_at, click_path, click_placement, click_session_id, click_distinct_id, click_gr_id
    FROM affiliate_orders
    WHERE reported_at IS NULL AND status <> 'Invalid'
      AND created_at > now() - make_interval(days => ${REPORT_WINDOW_DAYS})
    ORDER BY created_at
    LIMIT 200`;
  if (!rows.length) return 0;
  if (!(await send(rows.map(orderEvent)))) return 0;
  const ids = rows.map((r) => r.sub_order_id);
  await sql`UPDATE affiliate_orders SET reported_at = now() WHERE sub_order_id = ANY(${ids}::text[])`;
  return rows.length;
}

export async function ensureRunsTable(sql: any): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS affiliate_order_sync_runs (
      id      BIGSERIAL PRIMARY KEY,
      ran_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      ok      BOOLEAN NOT NULL,
      result  JSONB NOT NULL
    )`;
}

export interface SyncResult {
  ok: boolean;
  written: number;
  byStatus: Record<string, number>;
  fetched: Record<string, number>;
  clickJoin: 'ok' | 'unavailable';
  /** Clicks the log returned; a day of orders with this stuck at zero means clicks are not being stored. */
  clicks: number | null;
  attributed: number;
  /** Orders sent as affiliate_order_placed events in this run. */
  reported?: number;
  /** Days of orders this run asked the API for. */
  windowDays?: number;
  watched?: number;
  errors: string[];
}

const SHIP_TO_REGION: Record<string, string> = { IL: 'il', UK: 'uk', GB: 'uk', FR: 'fr', DE: 'de', ES: 'es', IT: 'it', RU: 'ru', US: 'us' };
const EU_SHIP_TO = new Set(['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'GR', 'HU', 'IE', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'SE', 'NO', 'CH']);

/** The site region a buyer of this order reads: the page they clicked, else their ship-to country. */
export function regionForOrder(o: { click_path?: string | null; ship_to_country?: string | null }): string {
  const fromClick = o.click_path && /^\/([a-z]{2})\//.exec(o.click_path)?.[1];
  if (fromClick) return fromClick;
  const cc = (o.ship_to_country || '').toUpperCase();
  return SHIP_TO_REGION[cc] || (EU_SHIP_TO.has(cc) ? 'eu' : 'us');
}

/**
 * Every product someone bought joins the daily price sweep in the buyer's region, so it
 * gets a price history, a saved copy and a sitemap entry like a visited product does.
 */
export async function watchBoughtProducts(sql: any, days = SYNC_WINDOW_DAYS): Promise<number> {
  const rows: Array<{ product_id: string; click_path: string | null; ship_to_country: string | null }> = await sql`
    SELECT DISTINCT product_id, click_path, ship_to_country FROM affiliate_orders
    WHERE status <> 'Invalid' AND product_id <> '' AND created_at > now() - make_interval(days => ${days})`;
  const pairs = new Map<string, { id: string; region: string }>();
  for (const r of rows) {
    const region = regionForOrder(r);
    pairs.set(`${r.product_id}|${region}`, { id: r.product_id, region });
  }
  if (!pairs.size) return 0;
  const ids = [...pairs.values()].map((p) => p.id);
  const regions = [...pairs.values()].map((p) => p.region);
  const added = await sql`
    INSERT INTO watched_products (product_id, region)
    SELECT * FROM unnest(${ids}::text[], ${regions}::text[])
    ON CONFLICT (product_id, region) DO NOTHING
    RETURNING product_id`;
  return added.length;
}

export interface SyncOptions { dryRun?: boolean; now?: Date; deadlineMs?: number; windowDays?: number }

export async function syncAffiliateOrders(opts: SyncOptions = {}): Promise<SyncResult> {
  const deadline = Date.now() + (opts.deadlineMs ?? Infinity);
  const windowDays = opts.windowDays ?? SYNC_WINDOW_DAYS;
  const { orders, fetched, errors } = await fetchOrders(opts.now, callAffiliateApi, windowDays, deadline);
  const sql = db();
  let log: Awaited<ReturnType<typeof loadClicks>> | null = null;
  try {
    if (sql) log = await loadClicks(sql);
  } catch (e: any) {
    errors.push(`click lookup failed: ${String(e?.message || e).slice(0, 200)}`);
  }
  if (log?.truncated) errors.push('click lookup hit its row limit; older clicks were not read');
  const clickFor = log ? attributeOrders(orders, log.clicks) : new Map<string, Click>();
  const byStatus: Record<string, number> = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const result: SyncResult = {
    ok: false, written: 0, byStatus, fetched, clickJoin: log ? 'ok' : 'unavailable', clicks: log ? log.clicks.length : null, attributed: clickFor.size, windowDays, errors,
  };
  if (opts.dryRun) {
    result.ok = errors.length === 0;
    return result;
  }
  if (!sql) {
    errors.push('DATABASE_URL not configured');
    return result;
  }
  try {
    await ensureOrdersTable(sql);
    result.written = await upsertOrders(sql, orders, clickFor, lookedUp(orders, log?.since ?? null));
  } catch (e: any) {
    errors.push(`write failed: ${String(e?.message || e).slice(0, 200)}`);
  }
  try {
    result.watched = await watchBoughtProducts(sql);
  } catch (e: any) {
    errors.push(`bought products not watched: ${String(e?.message || e).slice(0, 200)}`);
  }
  try {
    result.reported = await reportNewOrders(sql);
  } catch (e: any) {
    errors.push(`order events not sent: ${String(e?.message || e).slice(0, 200)}`);
  }
  result.ok = errors.length === 0;
  try {
    await ensureRunsTable(sql);
    await sql`INSERT INTO affiliate_order_sync_runs (ok, result) VALUES (${result.ok}, ${JSON.stringify(result)}::jsonb)`;
  } catch (e: any) {
    console.error('[AFFILIATE-ORDERS] could not record run', e?.message || e);
  }
  return result;
}

export interface EarningsRow {
  sub_order_id: string;
  status: string;
  product_id: string;
  product_title: string;
  currency: string;
  paid_cents: number;
  commission_paid_cents: number;
  commission_finished_cents: number | null;
  ship_to_country: string;
  tracking_id: string;
  created_at: string | Date;
  click_path: string | null;
  click_placement: string | null;
  click_checked: boolean;
}

function pageKey(r: Pick<EarningsRow, 'click_path' | 'click_placement' | 'click_checked'>): string {
  const page = r.click_path || (r.click_placement ? r.click_placement : null);
  if (!page) return r.click_checked ? 'no Shopli click found' : 'click not looked up (before the click log)';
  return r.click_placement === SAME_COUNTRY ? `${page} (likely: same country, another product)` : page;
}

const ATTRIBUTION_LABEL = {
  click: 'bought the product they clicked',
  same_checkout: 'same checkout as a clicked product',
  same_country: 'likely: same-country click, another product',
  none: 'no Shopli click found',
} as const;

interface Bucket { orders: number; gmvCents: number; commissionCents: number }
const bucket = (): Bucket => ({ orders: 0, gmvCents: 0, commissionCents: 0 });

export interface EarningsSummary {
  days: number;
  currency: string;
  total: Bucket;
  invalid: number;
  byStatus: Record<string, Bucket>;
  byCountry: Record<string, Bucket>;
  byTrackingId: Record<string, Bucket>;
  byPage: Record<string, Bucket>;
  byAttribution: Record<string, Bucket>;
  topProducts: Array<Bucket & { productId: string; title: string; href: string }>;
}

/** The page the product was clicked from, else the regional PDP for the ship-to country. */
export function productHref(r: Pick<EarningsRow, 'product_id' | 'ship_to_country' | 'click_path'>): string {
  return `/${regionForOrder(r)}/product/${r.product_id}`;
}

/** GMV and commission leave out invalid orders; they still count in byStatus. */
export function summarizeEarnings(rows: EarningsRow[], days: number, now = new Date()): EarningsSummary[] {
  const since = now.getTime() - days * 86400000;
  const perCurrency = new Map<string, EarningsSummary>();
  const products = new Map<string, Map<string, Bucket & { productId: string; title: string; href: string }>>();
  for (const r of rows) {
    if (new Date(r.created_at).getTime() < since) continue;
    let s = perCurrency.get(r.currency);
    if (!s) {
      s = { days, currency: r.currency, total: bucket(), invalid: 0, byStatus: {}, byCountry: {}, byTrackingId: {}, byPage: {}, byAttribution: {}, topProducts: [] };
      perCurrency.set(r.currency, s);
      products.set(r.currency, new Map());
    }
    const valid = r.status !== 'Invalid';
    const gmv = valid ? Number(r.paid_cents) : 0;
    const commission = expectedCommissionCents({
      status: r.status,
      commissionPaidCents: Number(r.commission_paid_cents),
      commissionFinishedCents: r.commission_finished_cents == null ? null : Number(r.commission_finished_cents),
    });
    const add = (b: Bucket) => { b.orders++; b.gmvCents += gmv; b.commissionCents += commission; };
    add(s.byStatus[r.status] ||= bucket());
    if (!valid) { s.invalid++; continue; }
    add(s.total);
    add(s.byCountry[r.ship_to_country || '?'] ||= bucket());
    add(s.byTrackingId[r.tracking_id || '?'] ||= bucket());
    add(s.byPage[pageKey(r)] ||= bucket());
    add(s.byAttribution[ATTRIBUTION_LABEL[attributionOf(r)]] ||= bucket());
    const pm = products.get(r.currency)!;
    let p = pm.get(r.product_id);
    if (!p) { p = { ...bucket(), productId: r.product_id, title: r.product_title, href: productHref(r) }; pm.set(r.product_id, p); }
    add(p);
  }
  for (const [cur, s] of perCurrency) {
    s.topProducts = [...products.get(cur)!.values()].sort((a, b) => b.commissionCents - a.commissionCents).slice(0, 10);
  }
  return [...perCurrency.values()];
}

export async function loadSyncStatus(sql: any): Promise<{ lastRun: { at: string; ok: boolean; errors: string[]; clicks: number | null } | null; lastOkAt: string | null }> {
  await ensureRunsTable(sql);
  const [last] = await sql`SELECT ran_at, ok, result FROM affiliate_order_sync_runs ORDER BY ran_at DESC LIMIT 1`;
  const [okRow] = await sql`SELECT max(ran_at) AS at FROM affiliate_order_sync_runs WHERE ok`;
  return {
    lastRun: last ? { at: last.ran_at, ok: last.ok, errors: last.result?.errors ?? [], clicks: last.result?.clicks ?? null } : null,
    lastOkAt: okRow?.at ?? null,
  };
}

export async function loadEarningsRows(sql: any, days: number): Promise<EarningsRow[]> {
  await ensureOrdersTable(sql);
  return sql`
    SELECT sub_order_id, status, product_id, product_title, currency, paid_cents, commission_paid_cents,
           commission_finished_cents, ship_to_country, tracking_id, created_at, click_path, click_placement, click_checked
    FROM affiliate_orders
    WHERE created_at > now() - make_interval(days => ${days})
    ORDER BY created_at DESC`;
}
