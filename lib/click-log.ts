import { goProductId, isBotUserAgent } from './out-link';

export interface Click { productId: string; at: string; path: string; placement: string | null; country?: string }
export type NewClick = Omit<Click, 'at'>;

const PATH_RE = /^\/[\w\-/.%]{0,200}$/;
const PLACEMENT_RE = /^[\w.-]{1,60}$/;

export const countryCode = (v: unknown) => (typeof v === 'string' && /^[A-Z]{2}$/.test(v) ? v : '');

/** The buy click a page reported, or null for anything we should not store. */
export function parseClick(body: unknown, userAgent: string | undefined, country: unknown): NewClick | null {
  let b: any = body;
  try {
    if (typeof b === 'string') b = JSON.parse(b);
  } catch {
    return null;
  }
  const productId = goProductId(b?.product_id);
  if (!productId || isBotUserAgent(userAgent)) return null;
  const path = typeof b.path === 'string' && PATH_RE.test(b.path) ? b.path : '';
  const placement = typeof b.placement === 'string' && PLACEMENT_RE.test(b.placement) ? b.placement : null;
  return { productId, path, placement, country: countryCode(country) };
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
      INSERT INTO affiliate_clicks (product_id, country, path, placement)
      VALUES (${c.productId}, ${c.country || ''}, ${c.path}, ${c.placement})`;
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
