import { getPicks } from './picks';
import { selectTiktokPicks, type TiktokPick } from './tiktok-picks';

const REPEAT_AFTER_DAYS = 30;
const PAGE_DAYS = 7;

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

let ensured: Promise<void> | null = null;
function ensureTable(sql: any): Promise<void> {
  ensured ??= sql`
    CREATE TABLE IF NOT EXISTS tiktok_picks (
      day        DATE NOT NULL,
      position   INT NOT NULL,
      product_id TEXT NOT NULL,
      body       JSONB NOT NULL,
      PRIMARY KEY (day, position)
    )`.then(() => undefined, (e: unknown) => { ensured = null; throw e; });
  return ensured!;
}

const rowsToPicks = (rows: any[]): TiktokPick[] => rows.map((r) => r.body as TiktokPick);

/** Recent days, newest first, for the page the TikTok bio links to. */
export async function readTiktokPicks(days = PAGE_DAYS): Promise<TiktokPick[]> {
  const sql = db();
  if (!sql) return [];
  await ensureTable(sql);
  return rowsToPicks(await sql`
    SELECT body FROM tiktok_picks WHERE day > current_date - ${days}::int ORDER BY day DESC, position`);
}

/** Today's picks; the first call of the day chooses and stores them so the video and the page agree. */
export async function todaysTiktokPicks(today = new Date().toISOString().slice(0, 10)): Promise<TiktokPick[]> {
  const sql = db();
  if (!sql) throw new Error('no database');
  await ensureTable(sql);
  const stored = await sql`SELECT body FROM tiktok_picks WHERE day = ${today}::date ORDER BY position`;
  if (stored.length) return rowsToPicks(stored);
  const shown = await sql`SELECT DISTINCT product_id FROM tiktok_picks WHERE day > ${today}::date - ${REPEAT_AFTER_DAYS}::int`;
  const pool = await getPicks('il', { limit: 200, reason: 'price_drop' });
  const picks = selectTiktokPicks(pool, new Set(shown.map((r: any) => String(r.product_id))), today);
  for (const p of picks) {
    await sql`INSERT INTO tiktok_picks (day, position, product_id, body)
      VALUES (${today}::date, ${p.position}, ${p.productId}, ${JSON.stringify(p)}::jsonb) ON CONFLICT DO NOTHING`;
  }
  return rowsToPicks(await sql`SELECT body FROM tiktok_picks WHERE day = ${today}::date ORDER BY position`);
}
