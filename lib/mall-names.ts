import { getProductsByIds, localListingId, otherListingId } from './aliexpress';
import type { Pick } from './picks';
import { getRegion } from './regions';
import { db } from './trend-store';

const IDS_PER_CALL = 30;
/** Names asked of AliExpress for one mall, for the products none of our English records hold. */
const ASK_AT_MOST = 90;
const ASK_MS = 6000;

/** English names we have on record, by the number the product carries outside the US. */
async function recorded(ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const sql = db();
  if (!sql || !ids.length) return names;
  const both = [...new Set(ids.flatMap((id) => [id, otherListingId(id) ?? id]))];
  const rows: Array<{ product_id: string; title: string }> = await sql`
    SELECT product_id, title FROM feed_products
    WHERE product_id = ANY(${both}::text[]) AND region IN ('eu', 'uk', 'us') AND title <> ''`;
  for (const r of rows) {
    const id = localListingId(String(r.product_id), 'eu');
    if (!names.has(id)) names.set(id, r.title);
  }
  return names;
}

async function asked(ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const calls = [];
  for (let i = 0; i < ids.length; i += IDS_PER_CALL) {
    calls.push(
      getProductsByIds(ids.slice(i, i + IDS_PER_CALL), 'eu', { offerOnly: true, asOnPage: true, atMost: IDS_PER_CALL })
        .then((found) => found.forEach((f) => f.title && names.set(String(f.id), f.title)))
        .catch(() => undefined)
    );
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([Promise.all(calls), new Promise((done) => { timer = setTimeout(done, ASK_MS); })]);
  clearTimeout(timer);
  return names;
}

/**
 * The same picks under their English names. The mall is in English and decides by the name
 * which shop a product belongs to, while Israeli, German or Russian picks carry the name
 * AliExpress shows there. A pick whose English name can't be found keeps its own.
 */
export async function withEnglishNames(
  region: string,
  picks: Pick[],
  read: { recorded: (ids: string[]) => Promise<Map<string, string>>; asked: (ids: string[]) => Promise<Map<string, string>> } = { recorded, asked }
): Promise<Pick[]> {
  if (getRegion(region).lang === 'en' || !picks.length) return picks;
  const ids = picks.map((p) => p.productId);
  const names = new Map(await read.recorded(ids).catch(() => new Map<string, string>()));
  const missing = ids.filter((id) => !names.has(id)).slice(0, ASK_AT_MOST);
  if (missing.length) for (const [id, name] of await read.asked(missing)) names.set(id, name);
  return picks.map((p) => (names.has(p.productId) ? { ...p, title: names.get(p.productId)! } : p));
}
