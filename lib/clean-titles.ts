import { capped } from './api-cache';

/**
 * Short Spanish and Italian product names for the Telegram posts and the
 * Pinterest feeds. /api/cron/clean-titles writes them each morning for the
 * day's picks; a product without one keeps the seller's title.
 */

export const CLEAN_LANGS = ['es', 'it'] as const;
export type CleanLang = (typeof CLEAN_LANGS)[number];

/** Raise it when titlePrompt or titleProblem changes: the job then names the day's picks again. */
export const NAMES_VERSION = 2;

export interface Named { productId: string; title: string }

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

let ensured = false;
async function ensureTable(sql: any) {
  if (ensured) return;
  await sql`
    CREATE TABLE IF NOT EXISTS clean_titles (
      product_id   TEXT NOT NULL,
      lang         TEXT NOT NULL,
      title        TEXT NOT NULL,
      source_title TEXT NOT NULL,
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (product_id, lang)
    )`;
  ensured = true;
}

let versioned = false;
/** The first table had no version. Only the job needs it, so only the job alters the table. */
async function ensureVersion(sql: any) {
  if (versioned) return;
  await ensureTable(sql);
  await sql`ALTER TABLE clean_titles ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1`;
  versioned = true;
}

/** Products the current prompt has named from the title the seller has now. Throws when the table cannot be read. */
export async function namedAlready(lang: CleanLang, items: Named[], sql: any = db()): Promise<Set<string>> {
  if (!sql) throw new Error('no database for titles');
  if (!items.length) return new Set();
  await ensureVersion(sql);
  const source = new Map(items.map((i) => [i.productId, i.title]));
  const rows: Array<Record<string, any>> = await sql`
    SELECT product_id, source_title FROM clean_titles
    WHERE lang = ${lang} AND product_id = ANY(${[...source.keys()]}::text[]) AND version = ${NAMES_VERSION}`;
  return new Set(rows.filter((r) => source.get(String(r.product_id)) === r.source_title).map((r) => String(r.product_id)));
}

/** Cleaned names by product id. One made from a title the seller has since changed is left out. Throws when the table cannot be read. */
export async function readCleanTitles(lang: CleanLang, items: Named[], sql: any = db()): Promise<Map<string, string>> {
  if (!sql) throw new Error('no database for titles');
  const source = new Map(items.map((i) => [i.productId, i.title]));
  if (!source.size) return new Map();
  await ensureTable(sql);
  const rows: Array<Record<string, any>> = await sql`
    SELECT product_id, title, source_title FROM clean_titles
    WHERE lang = ${lang} AND product_id = ANY(${[...source.keys()]}::text[])`;
  return new Map(rows.filter((r) => source.get(String(r.product_id)) === r.source_title).map((r) => [String(r.product_id), String(r.title)]));
}

/** The same for a page or a post: no answer in time, or a language without cleaned names, gives none. */
export async function getCleanTitles(lang: string, items: Named[], sql: any = db()): Promise<Map<string, string>> {
  const known = CLEAN_LANGS.find((l) => l === lang);
  if (!known || !sql) return new Map();
  return capped(readCleanTitles(known, items, sql).catch(() => new Map<string, string>()), new Map<string, string>(), 1500);
}

export async function saveCleanTitles(lang: CleanLang, rows: Array<{ id: string; title: string; sourceTitle: string }>, sql: any = db()): Promise<void> {
  if (!rows.length) return;
  if (!sql) throw new Error('no database for titles');
  await ensureVersion(sql);
  await sql`
    INSERT INTO clean_titles (product_id, lang, title, source_title, version)
    SELECT id, ${lang}, t, s, ${NAMES_VERSION}::int
    FROM UNNEST(${rows.map((r) => r.id)}::text[], ${rows.map((r) => r.title)}::text[], ${rows.map((r) => r.sourceTitle)}::text[]) AS n(id, t, s)
    ON CONFLICT (product_id, lang)
    DO UPDATE SET title = EXCLUDED.title, source_title = EXCLUDED.source_title, version = EXCLUDED.version, updated_at = now()`;
}

const LINK_WORDS: Record<CleanLang, Set<string>> = {
  es: new Set('de del la el los las un una unos unas para con y e o u en al a por'.split(' ')),
  it: new Set('di del della dello dei degli delle dell d da dal dalla per con e ed o in a ad al alla allo ai alle all su il lo la l i gli le un uno una'.split(' ')),
};

/** Sales words stay out even when the seller wrote them. */
const SALES_WORDS = /^(lujo|lusso|luxury|ideal|ideale|perfect[oa]s?|perfett[oaie]|super|mejor(es)?|miglior[ei]?|gratis|ofertas?|offert[ae]|calidad|qualita|premium|original(es)?|originale|oficial(es)?|ufficiale|barat[oa]s?|economic[oaie]s?|nuev[oa]s?|nuov[oaie]|garantizad[oa]s?|garantit[oaie]|increibles?|incredibil[ei])$/;

const FOR: Record<CleanLang, RegExp> = { es: /\spara\s/i, it: /\sper\s/i };

const PACK_COUNT = /\d\s*(uds?|unidad(es)?|piezas?|pz|pezz[oi]|pcs|ml|cm|mm|v|w|rpm)\b/i;

const words = (s: string): string[] =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** The same word, or its plural or other gender: cavo and cavi, guante and guantes. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const short = Math.min(a.length, b.length);
  if (short < 4 || Math.abs(a.length - b.length) > 2 || /\d/.test(a + b)) return false;
  let n = 0;
  while (n < short && a[n] === b[n]) n++;
  return n >= Math.max(3, short - 1);
}

/**
 * Why a generated name may not be used, or null when it may. Every word has to
 * come from the seller's title, so the model can add no claim, and the noun it
 * gives as the product type has to open the seller's title and be in the name.
 * So does what the product is for, when the listing says it.
 */
export function titleProblem(lang: CleanLang, named: { title?: unknown; type?: unknown; for?: unknown }, sourceTitle: string): string | null {
  const { title, type } = named;
  if (typeof title !== 'string' || typeof type !== 'string') return 'no title or type';
  const link = LINK_WORDS[lang];
  const said = words(title);
  if (title !== title.trim() || title.length < 6 || title.length > 60 || said.length < 2 || said.length > 10) return 'length';
  if (/[,;:|.!¡"\n]/.test(title)) return 'punctuation';
  if (PACK_COUNT.test(title)) return 'pack count or size';
  if (title === sourceTitle.trim()) return 'unchanged';
  if (link.has(said[said.length - 1])) return 'cut off';
  const sales = said.find((w) => SALES_WORDS.test(w));
  if (sales) return `sales word: ${sales}`;
  const source = words(sourceTitle);
  const added = said.find((w) => !link.has(w) && !source.some((s) => sameWord(w, s)));
  if (added) return `not in the listing: ${added}`;
  const noun = words(type).filter((w) => !link.has(w));
  const opening = words(sourceTitle.split(/[,;]/)[0]);
  if (!noun.length || !noun.every((n) => opening.some((s) => sameWord(n, s)))) return 'type does not open the listing';
  if (!noun.every((n) => said.some((w) => sameWord(n, w)))) return 'product type missing';
  const use = words(typeof named.for === 'string' ? named.for : '').filter((w) => !link.has(w));
  if (!use.length && FOR[lang].test(sourceTitle.split(/[,;]/)[0])) return 'use not given';
  if (use.some((u) => !source.some((s) => sameWord(u, s)))) return 'use not in the listing';
  if (use.length && !use.some((u) => said.some((w) => sameWord(u, w)))) return 'use missing';
  return null;
}

const LANGUAGE: Record<CleanLang, { name: string; example: string }> = {
  es: {
    name: 'Spanish',
    example: '{"title":"Guantes calentados por USB, guantes térmicos eléctricos de esquí recargables, guantes cálidos de invierno"} becomes {"type":"guantes","for":"esquí","title":"Guantes térmicos eléctricos de esquí"}',
  },
  it: {
    name: 'Italian',
    example: '{"title":"Guanti riscaldati USB, guanti termici elettrici da sci ricaricabili, guanti caldi invernali"} becomes {"type":"guanti","for":"sci","title":"Guanti termici elettrici da sci"}',
  },
};

export function titlePrompt(lang: CleanLang, items: Array<{ id: string; title: string; category: string }>): string {
  const { name, example } = LANGUAGE[lang];
  return `You shorten ${name} product titles for a shopping site. Each input title is a machine-translated AliExpress listing title stuffed with keywords.
For each one return:
- "type": the noun that says what the product is, copied from the start of the listing title.
- "for": what or whom the product is for or used on (cables, dogs and cats, hair, garlic), copied from anywhere in the listing title. Phone brands and models are not a use. Use "" only when the title does not say.
- "title": a natural ${name} product name of 2 to 8 words that contains that noun and says what it is for.
Rules for "title":
- Use only words that are in the listing title. You may change singular, plural or gender and add small linking words. Add no other word.
- Correct ${name} grammar, only the first word and brand names capitalised, no commas or full stops, no repeated words.
- Keep the brand or model if there is one.
- Leave out sizes, volts, pack counts, lists of phone models and sales words (luxury, ideal, perfect, super, best, new, quality).
Example: ${example}
Return ONLY a JSON array: [{"id":"...","type":"...","for":"...","title":"..."}]

Input:
${JSON.stringify(items)}`;
}
