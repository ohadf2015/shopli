import { capped } from './api-cache';
import { ttlMemo } from './memo';
import { withCards } from './product-copy';

/**
 * Natural Hebrew product titles.
 *
 * The AliExpress affiliate API's target_language=HE returns literal machine
 * translations of keyword-stuffed listing titles ("TIMEMORE צרפתי עיתונות
 * עיתונות, מכונת קפה תה" — literally "french press press, coffee machine
 * tea"). To a native speaker they read as spam, and they are the h3 on every
 * card and the text of every WhatsApp share on /il — the market shopli
 * targets hardest.
 *
 * The fix is an override table: a batch job (pages/api/cron/hebrew-titles.ts)
 * rewrites each garbled title into a short natural Hebrew title with an LLM
 * and stores it here. Render paths (lib/aliexpress.ts) swap the override in
 * for the API title and keep the full original on `originalTitle`.
 *
 * Everything fails open, matching lib/feed-store.ts: with no DATABASE_URL,
 * or on any query error, readers get an empty map and the site keeps the
 * sanitized API titles it had before.
 */

function db() {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    // Required lazily so builds and local runs without the dep configured
    // don't pay for it, matching lib/feed-store.ts.
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

/** Names put right by hand: the listing's machine translation led the writer to another product, to half of it, or to slang. */
const CORRECTED = new Map([
  ['1005010706963195', 'מחצלת לאוהל HODRGEAR PaperLite'],
  ['1005013255285817', 'צעצועי נחום תקום קטנים'],
  // From here on, one listing under its two numbers.
  ['1005007171289073', 'רפידות חימום USB לכפפות'],
  ['3256806984974321', 'רפידות חימום USB לכפפות'],
  ['1005007038413195', 'מועך וכף ערבוב לקוקטיילים LMETJMA'],
  ['3256806852098443', 'מועך וכף ערבוב לקוקטיילים LMETJMA'],
]);

/** Machine translation turned "tumbler toys" into this slang for women. As a glass it comes with its drink. */
const SLANG = /כוסי(ת|ות)(?!.*(יין|שוט|ליקר|וודקה|ויסקי|זכוכית))/;

/** A thing in Hebrew, and in the English title, that listings of its accessories also name. */
const HOSTS: Array<[RegExp, string]> = [
  [/^אוהל/, 'tents?'], [/^(טלפון|סמארטפון|אייפון)/, '(?:cell |mobile )?phones?|smartphones?|iphone'], [/^מצלמ/, 'cameras?'],
  [/^אופני/, 'bikes?|bicycles?'], [/^שעון/, 'watch(?:es)?'], [/^(רכב|מכונית)/, 'cars?'], [/^(מחשב|לפטופ)/, 'laptops?|computers?|notebooks?'],
  [/^אוזני/, 'headphones?|earphones?|earbuds?|headsets?'], [/^(מיטה|מיטת)/, 'beds?'], [/^שולחן/, 'tables?|desks?'],
  [/^(כיסא|כסא)/, 'chairs?'], [/^(דלת|דלתות)/, 'doors?'], [/^גיטרה/, 'guitars?'], [/^כפפ/, 'gloves?|mittens?'],
];
// "Accessories" is a word sellers add to anything; "accessory" says what the product is.
const PARTS = 'accessory|mats?|footprints?|ground ?sheets?|pads?|cases?|covers?|sleeves?|bags?|pouch(?:es)?|holders?|stands?|mounts?|brackets?|hangers?|straps?|bands?|stakes?|pegs?|poles?|ropes?|chargers?|cables?|protectors?|films?|hooks?|clips?|lights?|lamps?|stickers?|cleaners?|brush(?:es)?|legs?';

/**
 * Whether a Hebrew name calls an accessory by the thing it goes with: "tent" for a "Tent Vestibule Mat". Seen from the
 * English title, where the first mention of the thing runs into the accessory within two words.
 */
export function namesTheHost(hebrew: string, english: string): boolean {
  const host = HOSTS.find(([he]) => he.test(hebrew.trim()))?.[1];
  const first = host && english.toLowerCase().match(new RegExp(`\\b(?:${host})\\b((?:[\\s-]+[a-z]+){0,2})`));
  return !!first && new RegExp(`\\b(?:${PARTS})\\b`).test(first[1].split(/\b(?:with|and|for)\b/)[0]);
}

/** A Hebrew name that may not be shown for the product, going by the seller's English title when there is one. */
export const wrongHebrewName = (hebrew: string, english = ''): boolean => SLANG.test(hebrew) || namesTheHost(hebrew, english);

let ensured = false;
async function ensureTable(sql: any): Promise<boolean> {
  if (ensured) return true;
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS hebrew_titles (
        product_id   TEXT PRIMARY KEY,
        title        TEXT NOT NULL,
        source_title TEXT NOT NULL DEFAULT '',
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    ensured = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Overrides for a set of product ids. One round-trip for the whole page; a
 * miss simply means the product keeps its API title.
 */
// '' marks an id known to have no override.
const knownTitles = ttlMemo<string>();

export async function getHebrewTitles(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const clean = [...new Set(ids.map((id) => String(id || '').trim()).filter(Boolean))];
  const missing: string[] = [];
  for (const id of clean) {
    const t = CORRECTED.get(id) ?? knownTitles.get(id);
    if (t === undefined) missing.push(id);
    else if (t) out.set(id, t);
  }
  if (!missing.length) return out;
  const sql = db();
  if (!sql) return out;
  if (!(await ensureTable(sql))) return out;
  try {
    const rows: Array<Record<string, any>> = await sql`
      SELECT product_id, title FROM hebrew_titles
      WHERE product_id = ANY(${missing}::text[])`;
    const found = new Map<string, string>();
    for (const r of rows) {
      if (r.product_id && r.title) found.set(String(r.product_id), String(r.title));
    }
    for (const id of missing) {
      knownTitles.set(id, found.get(id) ?? '');
      if (found.has(id)) out.set(id, found.get(id)!);
    }
  } catch { /* fail open */ }
  return out;
}

/** Rows read straight from our tables carry the API's title; on the Hebrew site they take the override. */
export async function withHebrewTitles<T extends { title: string }>(
  region: string,
  items: T[],
  idOf: (item: T) => string,
  read: (ids: string[]) => Promise<Map<string, string>> = getHebrewTitles,
): Promise<T[]> {
  if (region !== 'il' || !items.length) return items;
  const titles = await capped(read(items.map(idOf)), new Map<string, string>(), 1500);
  return items.map((i) => (titles.has(idOf(i)) ? { ...i, title: titles.get(idOf(i))! } : i));
}

export async function saveHebrewTitles(
  rows: Array<{ id: string; title: string; sourceTitle?: string }>
): Promise<number> {
  const sql = db();
  if (!sql) return 0;
  if (!(await ensureTable(sql))) return 0;
  const clean = rows.filter((r) => r.id && r.title);
  if (!clean.length) return 0;
  try {
    await sql`
      INSERT INTO hebrew_titles (product_id, title, source_title)
      SELECT id, t, s
      FROM UNNEST(
        ${clean.map((r) => r.id)}::text[],
        ${clean.map((r) => r.title.slice(0, 120))}::text[],
        ${clean.map((r) => (r.sourceTitle || '').slice(0, 500))}::text[]
      ) AS t(id, t, s)
      ON CONFLICT (product_id)
      DO UPDATE SET
        title        = EXCLUDED.title,
        source_title = EXCLUDED.source_title,
        updated_at   = now()`;
    return clean.length;
  } catch {
    return 0;
  }
}

type Queued = { id: string; title: string; productType: string };

const queued = (r: Record<string, any>): Queued => ({ id: String(r.product_id), title: String(r.title || ''), productType: String(r.product_type || '') });

/**
 * Products with no override yet, the batch generator's work queue: the ones
 * visitors opened on /il first (they may be outside the swept catalogue), then
 * the il feed store, best sellers first.
 */
export async function getProductsMissingHebrewTitles(limit = 30, sql: any = db()): Promise<Queued[]> {
  if (!sql) return [];
  if (!(await ensureTable(sql))) return [];
  let visited: Queued[] = [];
  try {
    const rows: Array<Record<string, any>> = await withCards(sql, async () => sql`
      SELECT c.product_id, COALESCE(c.card, c.body)->>'title' AS title, COALESCE(c.card, c.body)->>'categoryPath' AS product_type
      FROM product_copies c
      LEFT JOIN hebrew_titles h ON h.product_id = c.product_id
      WHERE c.region = 'il' AND h.product_id IS NULL
      ORDER BY c.saved_at DESC
      LIMIT ${limit}`);
    visited = rows.map(queued);
  } catch { /* no copies table yet: the catalogue below is the whole queue */ }
  try {
    const rows: Array<Record<string, any>> = await sql`
      SELECT f.product_id, f.title, f.product_type
      FROM feed_products f
      LEFT JOIN hebrew_titles h ON h.product_id = f.product_id
      WHERE f.region = 'il' AND h.product_id IS NULL
      ORDER BY f.volume DESC, f.updated_at DESC
      LIMIT ${limit}`;
    return [...new Map([...visited, ...rows.map(queued)].map((q) => [q.id, q])).values()].slice(0, limit);
  } catch {
    return visited;
  }
}

/**
 * Validate one LLM-generated title before it can reach a page. Rejects
 * anything that would look as broken as what we are replacing: no Hebrew,
 * a near-copy of the source, keyword-stuffing length, slang, or an
 * accessory called by the thing it goes with.
 */
export function cleanGeneratedTitle(raw: unknown, sourceTitle: string, englishTitle = ''): string | null {
  if (typeof raw !== 'string') return null;
  const title = raw.replace(/\s+/g, ' ').replace(/^["'`]+|["'`]+$/g, '').trim();
  if (!/[א-ת]/.test(title)) return null;
  if (title.length < 4 || title.length > 60) return null;
  const words = title.split(' ').length;
  if (words < 2 || words > 8) return null;
  if (sourceTitle && title === sourceTitle.trim()) return null;
  if (wrongHebrewName(title, englishTitle)) return null;
  // No sizes / model-number junk the prompt told the model to drop.
  if (/\d\s?(מ"מ|מיליליטר|אונקיה|ml|oz|V\b|W\b)/i.test(title)) return null;
  return title;
}

/** A rewrite may only keep Latin words and numbers the listing already had: no invented brand, model or spec. */
export function addsNothingNew(title: string, sourceTitle: string): boolean {
  const source = sourceTitle.toLowerCase();
  return (title.toLowerCase().match(/[a-z]{2,}|\d+/g) || []).every((token) => source.includes(token));
}

/**
 * Parse the LLM's reply into {id, title} pairs. Tolerates the ```json fence
 * every model adds despite being told not to, and prose around the array.
 */
export function parseGeneratedTitles(text: string): Array<{ id: string; title: unknown }> {
  if (!text) return [];
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((r) => r && typeof r === 'object' && r.id != null);
  } catch {
    return [];
  }
}
