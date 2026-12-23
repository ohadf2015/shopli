import { capped } from './api-cache';
import { waitUntil } from '@vercel/functions';
import { ttlMemo } from './memo';

/**
 * The promotion links AliExpress issued, kept on our side so a page only ever
 * carries /api/go?id= and a click is still credited when the API refuses to
 * issue one at that moment. Rows live in api_cache as `link:<id>`.
 */
const KEEP_DAYS = 14;
const WRITE_DELAY_MS = 50;
const keyOf = (id: string) => `link:${id}`;

const savedHere = ttlMemo<true>(12 * 3600_000);
const waiting = new Map<string, string>();
let writing = false;

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  return require('@neondatabase/serverless').neon(url);
}

export function rememberLinks(links: Iterable<[id: string, link: string]>, sql: any = db()): void {
  if (!sql) return;
  for (const [id, link] of links) if (!savedHere.get(id)) waiting.set(id, link);
  if (writing || !waiting.size) return;
  writing = true;
  waitUntil(
    new Promise((resolve) => { setTimeout(resolve, WRITE_DELAY_MS); }).then(async () => {
      const batch = [...waiting];
      waiting.clear();
      writing = false;
      await sql`
        INSERT INTO api_cache (key, body, expires_at)
        SELECT t.key, jsonb_build_object('link', t.link), now() + make_interval(days => ${KEEP_DAYS})
        FROM UNNEST(${batch.map(([id]) => keyOf(id))}::text[], ${batch.map(([, link]) => link)}::text[]) AS t(key, link)
        ON CONFLICT (key) DO UPDATE SET body = EXCLUDED.body, expires_at = EXCLUDED.expires_at
        WHERE api_cache.expires_at < now() + make_interval(days => ${KEEP_DAYS / 2})`;
      for (const [id] of batch) savedHere.set(id, true);
    }).catch((e) => console.warn('buy links not stored', String(e).slice(0, 200)))
  );
}

export async function rememberedLinks(ids: string[], sql: any = db()): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const id of ids) if (waiting.has(id)) out.set(id, waiting.get(id)!);
  if (!sql || out.size === ids.length) return out;
  const rows: Array<{ key: string; link: string }> = await capped(
    sql`SELECT key, body->>'link' AS link FROM api_cache WHERE key = ANY(${ids.map(keyOf)}::text[]) AND expires_at > now()`,
    [],
    800
  );
  for (const r of rows) out.set(r.key.slice('link:'.length), r.link);
  return out;
}
