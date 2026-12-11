import { goProductId, isBotUserAgent } from './out-link';

export interface Click {
  productId: string;
  at: string;
  path: string;
  placement: string | null;
  country?: string;
  /** The PostHog session and visitor of the click, so an order it led to opens that visit's recording. */
  sessionId?: string | null;
  distinctId?: string | null;
  /** The Growth Radar visitor, so the order event joins the visit Growth Radar saw arrive. */
  grId?: string | null;
  /** The partner app slot whose card brought the shopper here (from the slot cookie), so an order can be credited to it. */
  via?: string | null;
}
export type NewClick = Omit<Click, 'at'>;

const PATH_RE = /^\/[\w\-/.%]{0,200}$/;
const PLACEMENT_RE = /^[\w.-]{1,60}$/;
const POSTHOG_ID_RE = /^[\w-]{8,80}$/;
const posthogId = (v: unknown) => (typeof v === 'string' && POSTHOG_ID_RE.test(v) ? v : null);

export const countryCode = (v: unknown) => (typeof v === 'string' && /^[A-Z]{2}$/.test(v) ? v : '');

/**
 * The buy click a page reported, or null for anything we should not store.
 * `assistant` is set when the request is an assistant acting for a person
 * (lib/out-link.ts assistantAgent); its agent string is not a crawler's.
 */
export function parseClick(body: unknown, userAgent: string | undefined, country: unknown, assistant = false): NewClick | null {
  let b: any = body;
  try {
    if (typeof b === 'string') b = JSON.parse(b);
  } catch {
    return null;
  }
  const productId = goProductId(b?.product_id);
  if (!productId || (!assistant && isBotUserAgent(userAgent))) return null;
  const path = typeof b.path === 'string' && PATH_RE.test(b.path) ? b.path : '';
  const placement = typeof b.placement === 'string' && PLACEMENT_RE.test(b.placement) ? b.placement : null;
  const click: NewClick = { productId, path, placement, country: countryCode(country) };
  const sessionId = posthogId(b.session_id);
  const distinctId = posthogId(b.distinct_id);
  if (sessionId) click.sessionId = sessionId;
  if (distinctId) click.distinctId = distinctId;
  const grId = posthogId(b.gr_id);
  if (grId) click.grId = grId;
  return click;
}

export async function ensureClicksTable(sql: any): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS affiliate_clicks (
      id         BIGSERIAL PRIMARY KEY,
      clicked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      product_id TEXT NOT NULL,
      country    TEXT NOT NULL DEFAULT '',
      path       TEXT NOT NULL DEFAULT '',
      placement  TEXT
    )`;
  await sql`CREATE INDEX IF NOT EXISTS affiliate_clicks_clicked_at ON affiliate_clicks (clicked_at)`;
  await sql`ALTER TABLE affiliate_clicks ADD COLUMN IF NOT EXISTS session_id TEXT, ADD COLUMN IF NOT EXISTS distinct_id TEXT, ADD COLUMN IF NOT EXISTS gr_id TEXT, ADD COLUMN IF NOT EXISTS via TEXT`;
}

let ensured = false;

/** Never throws: a lost click row must not break a redirect or a page. */
export async function recordClick(c: NewClick, sql: any = db()): Promise<void> {
  if (!sql) return;
  try {
    if (!ensured) {
      await ensureClicksTable(sql);
      ensured = true;
    }
    await sql`
      INSERT INTO affiliate_clicks (product_id, country, path, placement, session_id, distinct_id, gr_id, via)
      VALUES (${c.productId}, ${c.country || ''}, ${c.path}, ${c.placement}, ${c.sessionId ?? null}, ${c.distinctId ?? null}, ${c.grId ?? null}, ${c.via ?? null})`;
  } catch (e) {
    console.warn('affiliate click not stored', String(e).slice(0, 300));
  }
}

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  const { neon } = require('@neondatabase/serverless');
  return neon(url);
}
