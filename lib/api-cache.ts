import crypto from 'crypto';
import { ttlMemo } from './memo';

// Shared across function instances and deploys, unlike the CDN cache, which every deploy empties.
const TTL_SECONDS: Record<string, number> = {
  'aliexpress.affiliate.productdetail.get': 600,
  'aliexpress.affiliate.product.query': 600,
  'aliexpress.affiliate.featuredpromo.get': 3600,
  'aliexpress.affiliate.featuredpromo.products.get': 900,
  'aliexpress.affiliate.link.generate': 7 * 86400,
};
const DB_CAP_MS = 400;

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

export function capped<T>(work: Promise<T>, fallback: T, ms = DB_CAP_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    work.catch(() => fallback),
    new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), ms); }),
  ]).finally(() => clearTimeout(timer));
}

let ensured: Promise<boolean> | null = null;
function ensureTable(sql: any): Promise<boolean> {
  ensured ??= sql`
    CREATE TABLE IF NOT EXISTS api_cache (
      key        TEXT PRIMARY KEY,
      body       JSONB NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL
    )`.then(() => true, () => { ensured = null; return false; });
  return ensured!;
}

export function cacheKey(params: Record<string, string>): string | null {
  if (!TTL_SECONDS[params.method]) return null;
  const stable = Object.keys(params).filter((k) => k !== 'timestamp' && k !== 'sign').sort().map((k) => `${k}=${params[k]}`).join('&');
  return crypto.createHash('sha1').update(stable).digest('hex');
}

// A throttled or empty answer reads like "no such product"; storing one would spread it to every page.
export function worthKeeping(body: any): boolean {
  if (!body || body.error_response) return false;
  const text = JSON.stringify(body);
  return text.includes('"product_id"') || text.includes('"promotion_link"') || text.includes('"promo_name"');
}

// A stale answer is served once and refreshed behind it. Pages then cache that render for hours more,
// so answers carrying prices (offers.price in structured data) get a short window; links and promo names don't.
const PRICED = new Set([
  'aliexpress.affiliate.productdetail.get',
  'aliexpress.affiliate.product.query',
  'aliexpress.affiliate.featuredpromo.products.get',
]);
export const staleSeconds = (method: string) => (PRICED.has(method) ? 3600 : 6 * 3600);

// Holds an answer only while the database row would still read fresh.
const freshAnswers = ttlMemo<any>(undefined, 500);

export async function readApiCache(key: string, method: string): Promise<{ body: any; fresh: boolean } | null> {
  const held = freshAnswers.get(key);
  if (held !== undefined) return { body: held, fresh: true };
  const sql = db();
  if (!sql) return null;
  return capped((async () => {
    if (!(await ensureTable(sql))) return null;
    const rows = await sql`
      SELECT body, expires_at > now() AS fresh, (extract(epoch from expires_at) * 1000)::bigint AS until FROM api_cache
      WHERE key = ${key} AND expires_at > now() - make_interval(secs => ${staleSeconds(method)}) LIMIT 1`;
    if (!rows[0]) return null;
    const fresh = rows[0].fresh === true;
    if (fresh) freshAnswers.set(key, rows[0].body, Date.now(), Number(rows[0].until));
    return { body: rows[0].body, fresh };
  })(), null);
}

// AliExpress answered and this listing is not in the answer, as opposed to throttling or timing out. Asked for
// a listing it no longer has, product.query often ignores the id and returns an unrelated product.
// Only card price checks remember it; the product page never reads it, so a wrong one cannot turn a live product into a 404.
export function answeredWithout(body: any, id: string): boolean {
  if (!body || body.error_response) return false;
  const answer = Object.entries<any>(body).find(([k]) => /_(productdetail_get|product_query)_response$/.test(k))?.[1]?.resp_result;
  if (![200, 405].includes(Number(answer?.resp_code))) return false;
  const found = answer.result?.products?.product ?? answer.result?.ae_item_list ?? [];
  return ![found].flat().some((p: any) => String(p?.product_id) === id);
}

export const missKey = (key: string) => `miss:${key}`;

export async function writeApiMiss(key: string): Promise<void> {
  const sql = db();
  if (!sql) return;
  await capped((async () => {
    if (!(await ensureTable(sql))) return;
    await sql`
      INSERT INTO api_cache (key, body, expires_at)
      VALUES (${missKey(key)}, '{}'::jsonb, now() + interval '10 minutes')
      ON CONFLICT (key) DO UPDATE SET expires_at = EXCLUDED.expires_at`;
  })(), undefined);
}

let expiryIndexed = false;
/** Without the index each cleanup, over a thousand a day, read the whole table to find a handful of expired rows. */
async function dropExpired(sql: any): Promise<void> {
  if (!expiryIndexed) {
    await sql`CREATE INDEX IF NOT EXISTS api_cache_expires_at ON api_cache (expires_at)`;
    expiryIndexed = true;
  }
  await sql`DELETE FROM api_cache WHERE expires_at < now() - interval '1 day'`;
}

export async function writeApiCache(key: string, method: string, body: any): Promise<void> {
  const sql = db();
  if (!sql || !worthKeeping(body)) return;
  await capped((async () => {
    if (!(await ensureTable(sql))) return;
    await sql`
      INSERT INTO api_cache (key, body, expires_at)
      VALUES (${key}, ${JSON.stringify(body)}::jsonb, now() + make_interval(secs => ${TTL_SECONDS[method]}))
      ON CONFLICT (key) DO UPDATE SET body = EXCLUDED.body, expires_at = EXCLUDED.expires_at`;
    freshAnswers.set(key, body, Date.now(), Date.now() + TTL_SECONDS[method] * 1000);
    if (Math.random() < 0.01) await dropExpired(sql);
  })(), undefined);
}

/**
 * A page's resolved listings as of its last complete render, so a build can ship the page with its
 * products in it without asking AliExpress. Same table; kept for `days`, then the cleanup above removes it.
 */
export async function writeSnapshot(key: string, body: unknown, days = 1): Promise<void> {
  const sql = db();
  if (!sql) return;
  await capped((async () => {
    if (!(await ensureTable(sql))) return;
    await sql`
      INSERT INTO api_cache (key, body, expires_at)
      VALUES (${key}, ${JSON.stringify(body)}::jsonb, now() + make_interval(days => ${days}))
      ON CONFLICT (key) DO UPDATE SET body = EXCLUDED.body, expires_at = EXCLUDED.expires_at`;
  })(), undefined, 2000);
}

/** Unexpired snapshots whose key starts with `prefix`. */
export async function readSnapshots(prefix: string): Promise<Map<string, any>> {
  const sql = db();
  if (!sql) return new Map();
  const rows: Array<{ key: string; body: any }> = await capped((async () => {
    if (!(await ensureTable(sql))) return [];
    return sql`SELECT key, body FROM api_cache WHERE starts_with(key, ${prefix}) AND expires_at > now()`;
  })(), [], 5000);
  return new Map(rows.map((r) => [r.key, r.body]));
}
