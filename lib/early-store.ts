/** Database side of the early finds: one row per product type, its whole record in `body`. */
import { getProductsByIds, searchAliExpress } from './aliexpress';
import { coverageList } from './trend-engine';
import { coveredBy, GEO_REGION } from './trend-radar';
import { chooseListings } from './trend-article';
import { readTracked } from './trend-page-store';
import { addKeyword, db, ensureTrendTables } from './trend-store';
import { watchProduct } from './trend-velocity';
import { listingsNaming, MIN_NAMED_LISTINGS } from './trending-now';
import { passesQualityGate } from './quality';
import { SEEDS } from './trend-signals';
import { clipReading, MAX_ORDERS_AT_FIND, proposalProblems, salesReading, stageOf, withReading, type Clip, type EarlyFind, type EarlyListing, type EarlyReading } from './early';

const WATCH_REGION = 'us';
const PER_FIND = 4;

let ensured = false;
async function ensureEarlyTable(sql: any): Promise<void> {
  if (ensured) return;
  await sql`CREATE TABLE IF NOT EXISTS early_finds (
    term TEXT PRIMARY KEY, body JSONB NOT NULL, found_on DATE NOT NULL DEFAULT CURRENT_DATE, updated_on DATE NOT NULL DEFAULT CURRENT_DATE)`;
  ensured = true;
}

export async function listFinds(sql: any): Promise<EarlyFind[]> {
  await ensureEarlyTable(sql);
  const rows: Array<{ body: EarlyFind }> = await sql`SELECT body FROM early_finds ORDER BY found_on DESC, term LIMIT 200`;
  return rows.map((r) => r.body);
}

async function saveFind(sql: any, f: EarlyFind): Promise<void> {
  await sql`INSERT INTO early_finds (term, body, found_on) VALUES (${f.term}, ${JSON.stringify(f)}::jsonb, ${f.foundOn}::date)
    ON CONFLICT (term) DO UPDATE SET body = EXCLUDED.body, updated_on = CURRENT_DATE`;
}

async function searchGrowth(sql: any, term: string): Promise<number | null> {
  const rows: Array<{ g: number | null }> = await sql`
    SELECT max(growth)::float AS g FROM trend_signals WHERE keyword = ${term} AND seen_on >= CURRENT_DATE - 2 AND level >= 0.03`;
  return rows[0]?.g ?? null;
}

const slim = (p: any): EarlyListing => ({ id: p.id, title: p.title, price: p.price, currency: p.currency, imageUrl: p.imageUrl, volume: p.volume });

/** Today's price and title of the watched listings in each region; a region that does not answer keeps yesterday's. */
async function regionListings(ids: string[], old: Record<string, EarlyListing[]>): Promise<Record<string, EarlyListing[]>> {
  const out: Record<string, EarlyListing[]> = { ...old };
  await Promise.all(Object.values(GEO_REGION).map(async (region) => {
    const got = await getProductsByIds(ids, region).catch(() => []);
    const ok = got.filter((p) => p.price > 0 && p.imageUrl).map(slim);
    if (ok.length) out[region] = ok;
  }));
  return out;
}

export interface FindInput { term: string; names?: any; what?: any; sources?: any[]; clips?: Clip[] }
export interface FindOutcome { term: string; status: 'added' | 'measured' | 'rejected'; stage?: string; problems: string[] }

/** Measures a find we already watch, or checks a proposed one and starts watching it. */
export async function takeFind(sql: any, input: FindInput, today: string, dry = false): Promise<FindOutcome> {
  await Promise.all([ensureEarlyTable(sql), ensureTrendTables(sql)]);
  const term = String(input.term || '').trim().toLowerCase();
  const rows: Array<{ body: EarlyFind }> = await sql`SELECT body FROM early_finds WHERE term = ${term}`;
  const known = rows[0]?.body;
  const week = clipReading(term, Array.isArray(input.clips) ? input.clips : [], today);
  let find: EarlyFind;

  if (known) {
    // New wording for a find already on the page goes through the same check as a proposal.
    find = { ...known, names: { ...known.names, ...input.names }, what: { ...known.what, ...input.what } };
    const problems = input.names || input.what ? proposalProblems(find) : [];
    if (problems.length) return { term, status: 'rejected', problems };
  } else {
    const proposal = { term, names: input.names || {}, what: input.what || {}, sources: input.sources || [] };
    const problems = proposalProblems(proposal);
    if (SEEDS.includes(term) || coveredBy(term, WATCH_REGION, coverageList())) problems.push('known: already covered by a guide or the daily keyword list');
    if (problems.length) return { term, status: 'rejected', problems };
    const named = (await searchAliExpress(term, WATCH_REGION, 40, 'EN')).filter((p) => passesQualityGate(p) && listingsNaming(term, [p]) === 1);
    if (named.length < MIN_NAMED_LISTINGS) return { term, status: 'rejected', problems: [`listings: ${named.length} name it`] };
    const chosen = chooseListings(named, PER_FIND);
    const orders = chosen.reduce((n, p) => n + (p.volume || 0), 0);
    if (orders > MAX_ORDERS_AT_FIND) return { term, status: 'rejected', problems: [`known: ${orders} orders already`] };
    find = { ...proposal, topClip: null, listings: { [WATCH_REGION]: chosen.map(slim) }, readings: [], foundOn: today, updatedOn: today } as EarlyFind;
  }

  const ids = (find.listings[WATCH_REGION] || []).map((l) => l.id);
  const listings = await regionListings(ids, find.listings);
  if (!dry) for (const l of listings[WATCH_REGION] || []) await watchProduct(WATCH_REGION, { id: l.id, volume: l.volume, price: l.price }, 'id').catch(() => false);
  const tracked = await readTracked(sql, WATCH_REGION, ids);
  const reading: EarlyReading = {
    day: today,
    clips: week.clips,
    clipViews: week.clipViews,
    ...salesReading([...tracked.values()]),
    search: await searchGrowth(sql, term),
  };
  find = { ...find, listings, topClip: week.top ?? find.topClip, readings: withReading(find.readings, reading), updatedOn: today };
  if (!dry) {
    await saveFind(sql, find);
    if (!known) for (const geo of Object.keys(GEO_REGION)) await addKeyword(sql, geo, term, find.sources[0].url, 'early');
  }
  return { term, status: known ? 'measured' : 'added', stage: stageOf(find), problems: [] };
}

export async function dropFind(sql: any, term: string): Promise<boolean> {
  await ensureEarlyTable(sql);
  return (await sql`DELETE FROM early_finds WHERE term = ${term} RETURNING term`).length > 0;
}

/** Below this many finds a region's page is too thin to be indexed, so nothing lists it. */
export const MIN_INDEXED = 6;

/** Regions whose early finds page is full enough for the sitemap and for links to it. Fails open to none. */
export async function earlyListedRegions(sql: any = db()): Promise<Set<string>> {
  const finds = sql ? await listFinds(sql).catch(() => []) : [];
  return new Set(Object.values(GEO_REGION).filter((r) => finds.filter((f) => f.listings[r]?.length).length >= MIN_INDEXED));
}
