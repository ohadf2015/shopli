import { isValidRegion } from './regions';
import { isBotUserAgent } from './out-link';
import { categoryKey } from './discovery-learn';

export const BEACON_SURFACES = ['home_drops', 'home_sellers', 'home_finds', 'recent', 'because', 'pdp_similar', 'pdp_popular', 'pdp_instead', 'pdp_with', 'pdp_surprise', 'wishlist_starter', 'compare_starter', 'trend_risers', 'guide_closest'] as const;
export const MAX_BEACON_EVENTS = 30;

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

export interface CatalogEntry {
  category: string;
  price: number;
  dropPct: number;
}

export const DAILY_EVENT_CAP = 60;

/** The client only names the card and the action; category, price and discount come from our own catalog. */
export function parseBeacon(
  body: unknown,
  ua: string | undefined,
  countryHeader: unknown,
  catalog: Map<string, CatalogEntry>,
  budget: number
): { rows: StatIncrement[]; accepted: number } | null {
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
  const valid = (e: any) =>
    e &&
    typeof e === 'object' &&
    (e.t === 'i' || e.t === 'c') &&
    (BEACON_SURFACES as readonly string[]).includes(e.s) &&
    typeof e.p === 'string' &&
    /^[0-9A-Za-z_-]{1,40}$/.test(e.p);
  if (!events.every(valid)) return null;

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

  const viewed = new Set<string>();
  const clicked = new Set<string>();
  let accepted = 0;
  for (const e of [...events.filter((x) => x.t === 'i'), ...events.filter((x) => x.t === 'c')]) {
    const item = catalog.get(e.p);
    const card = `${e.s}:${e.p}`;
    const click = e.t === 'c';
    if (!item || accepted >= budget) continue;
    if (click ? clicked.has(card) || !viewed.has(card) : viewed.has(card)) continue;
    (click ? clicked : viewed).add(card);
    accepted++;
    add(e.s, 'product', e.p, click);
    if (item.category) add(e.s, 'category', categoryKey(item.category), click);
    add(e.s, 'price_band', priceBand(item.price), click);
    add(e.s, 'discount_band', discountBand(item.dropPct), click);
    add(e.s, 'device', device, click);
  }
  return { rows: [...folded.values()], accepted };
}

export function dailyBudget(cap = DAILY_EVENT_CAP) {
  let day = '';
  const used = new Map<string, number>();
  const roll = (today: string) => {
    if (today !== day) {
      day = today;
      used.clear();
    }
  };
  return {
    left(key: string, today: string) {
      roll(today);
      return Math.max(0, cap - (used.get(key) || 0));
    },
    spend(key: string, n: number) {
      used.set(key, (used.get(key) || 0) + n);
    },
  };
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
