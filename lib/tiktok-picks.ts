import { getPicks, type Pick } from './picks';
import { PICK_WINDOW_DAYS } from './ranking';
import { passesFeaturedGate } from './quality';
import { DUTY_FREE_THRESHOLD_USD, USD_TO_ILS_RATE } from './landed-cost';

export const TIKTOK_PICKS_PER_DAY = 3;
export const TIKTOK_MIN_DROP_PCT = 10;
export const TIKTOK_MIN_PER_DAY = 5;
const REPEAT_AFTER_DAYS = 30;
const PAGE_DAYS = 7;

export interface TiktokPick {
  day: string;
  position: number;
  productId: string;
  title: string;
  price: number;
  usualPrice: number;
  dropPct: number;
  perDay: number;
  rating: number;
  imageUrl: string;
  videoUrl: string | null;
}

/**
 * Today's video products: real drops against their own 14-day median, selling, well rated,
 * under the duty-free line so the shown price is what reaches Israel. A Latin word in the
 * Hebrew title is a brand or character name, which on TikTok reads as a knockoff ad.
 */
export function selectTiktokPicks(pool: Pick[], recentlyShown: Set<string>, day: string, usdIls = USD_TO_ILS_RATE): TiktokPick[] {
  const dutyFreeIls = DUTY_FREE_THRESHOLD_USD * usdIls;
  return pool
    .filter((p) =>
      p.reason === 'price_drop' &&
      p.dropPct >= TIKTOK_MIN_DROP_PCT &&
      p.perDay >= TIKTOK_MIN_PER_DAY &&
      p.priceMedian != null &&
      p.price < dutyFreeIls &&
      passesFeaturedGate(p) &&
      !/[A-Za-z]/.test(p.title) &&
      !recentlyShown.has(p.productId))
    .slice(0, TIKTOK_PICKS_PER_DAY)
    .map((p, i) => ({
      day,
      position: i + 1,
      productId: p.productId,
      title: p.title,
      price: p.price,
      usualPrice: Math.round(p.priceMedian! * 100) / 100,
      dropPct: p.dropPct,
      perDay: Math.round(p.perDay),
      rating: p.rating,
      imageUrl: p.imageUrl,
      videoUrl: p.videoUrl || null,
    }));
}

/** The window behind usualPrice, printed on the page. */
export const TIKTOK_WINDOW_DAYS = PICK_WINDOW_DAYS;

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
