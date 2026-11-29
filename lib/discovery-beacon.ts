import { isValidRegion } from './regions';
import { isBotUserAgent } from './out-link';

export const BEACON_SURFACES = ['home_drops', 'home_sellers', 'home_finds', 'recent', 'because'] as const;
export const MAX_BEACON_EVENTS = 60;
const MAX_KEY = 80;

export interface StatIncrement {
  region: string;
  country: string;
  surface: string;
  dim: string;
  key: string;
  impressions: number;
  clicks: number;
}

export function priceBand(price: number): string {
  if (price < 10) return '<10';
  if (price < 30) return '10-30';
  if (price < 100) return '30-100';
  return '100+';
}

export function discountBand(pct: number): string {
  if (pct < 10) return 'none';
  if (pct < 25) return '10-25';
  return '25+';
}

function deviceOf(ua: string): string {
  if (/iPad|Tablet/i.test(ua)) return 'tablet';
  return /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop';
}

const text = (v: unknown, re: RegExp) => (typeof v === 'string' && v.length <= MAX_KEY && re.test(v) ? v : null);
const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);

/**
 * Trust boundary for the rail beacon: anything malformed, oversized or from a bot is dropped whole.
 * Returns the batch folded into one row per counter, ready for a single upsert.
 */
export function parseBeacon(body: unknown, ua: string | undefined, countryHeader: unknown): StatIncrement[] | null {
  if (isBotUserAgent(ua)) return null;
  let data: any = body;
  if (typeof body === 'string') {
    try {
      data = JSON.parse(body);
    } catch {
      return null;
    }
  }
  if (!data || typeof data !== 'object' || !isValidRegion(String(data.region))) return null;
  const events = data.events;
  if (!Array.isArray(events) || !events.length || events.length > MAX_BEACON_EVENTS) return null;
  const region = String(data.region);
  const country = typeof countryHeader === 'string' && /^[A-Z]{2}$/.test(countryHeader) ? countryHeader : 'XX';
  const device = deviceOf(ua || '');

  const folded = new Map<string, StatIncrement>();
  const add = (surface: string, dim: string, key: string, click: boolean) => {
    const id = `${surface}\u0000${dim}\u0000${key}`;
    const row = folded.get(id) || { region, country, surface, dim, key, impressions: 0, clicks: 0 };
    if (click) row.clicks++;
    else row.impressions++;
    folded.set(id, row);
  };

  for (const e of events) {
    if (!e || typeof e !== 'object' || (e.t !== 'i' && e.t !== 'c')) return null;
    const surface = (BEACON_SURFACES as readonly string[]).includes(e.s) ? (e.s as string) : null;
    const product = text(e.p, /^[0-9A-Za-z_-]{1,40}$/);
    if (!surface || !product) return null;
    const category = e.c === undefined || e.c === '' ? null : text(e.c, /^[^<>\u0000-\u001f]+$/);
    if (e.c && !category) return null;
    const price = num(e.pr, 0, 1e6);
    if (e.pr !== undefined && price === null) return null;
    const drop = num(e.d ?? 0, -100, 100);
    if (drop === null) return null;
    const click = e.t === 'c';
    add(surface, 'product', product, click);
    if (category) add(surface, 'category', category, click);
    if (price !== null) add(surface, 'price_band', priceBand(price), click);
    add(surface, 'discount_band', discountBand(drop), click);
    add(surface, 'device', device, click);
  }
  return [...folded.values()];
}

let ensured = false;

export async function recordStats(sql: any, rows: StatIncrement[]): Promise<boolean> {
  if (!rows.length) return true;
  try {
    if (!ensured) {
      await sql`
        CREATE TABLE IF NOT EXISTS discovery_stats (
          region      TEXT NOT NULL,
          day         DATE NOT NULL,
          dim         TEXT NOT NULL,
          key         TEXT NOT NULL,
          surface     TEXT NOT NULL,
          country     TEXT NOT NULL,
          impressions INTEGER NOT NULL DEFAULT 0,
          clicks      INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (region, day, dim, key, surface, country)
        )`;
      ensured = true;
    }
    const col = (f: (r: StatIncrement) => unknown) => rows.map(f);
    await sql`
      INSERT INTO discovery_stats (region, day, dim, key, surface, country, impressions, clicks)
      SELECT region, CURRENT_DATE, dim, key, surface, country, impressions, clicks
      FROM unnest(
        ${col((r) => r.region)}::text[], ${col((r) => r.dim)}::text[], ${col((r) => r.key)}::text[],
        ${col((r) => r.surface)}::text[], ${col((r) => r.country)}::text[],
        ${col((r) => r.impressions)}::int[], ${col((r) => r.clicks)}::int[]
      ) AS t(region, dim, key, surface, country, impressions, clicks)
      ON CONFLICT (region, day, dim, key, surface, country) DO UPDATE SET
        impressions = discovery_stats.impressions + EXCLUDED.impressions,
        clicks = discovery_stats.clicks + EXCLUDED.clicks`;
    return true;
  } catch (e) {
    console.warn('discovery_stats write failed', String(e).slice(0, 300));
    return false;
  }
}
