export interface StatRow {
  dim: string;
  key: string;
  impressions: number;
  clicks: number;
}

export interface Posterior {
  key: string;
  impressions: number;
  clicks: number;
  ctr: number;
  boost: number;
}

export interface Learned {
  region: string;
  day: string;
  baseline: { impressions: number; clicks: number; ctr: number };
  categories: Map<string, Posterior>;
  products: Map<string, Posterior>;
  /** Paid AliExpress orders per product in this region, decayed like the clicks: what people actually bought. */
  orders?: Map<string, number>;
}

export const LEARN_WINDOW_DAYS = 28;
export const HALF_LIFE_DAYS = 7;
export const BOOST_MIN = 0.75;
export const BOOST_MAX = 1.4;
/** Pseudo-views each level's prior is worth: a product needs ~this many views before its own clicks outweigh its category's. */
export const PRIOR_STRENGTH = 200;
const PRIOR_CTR = 0.05;
const EXPLORE = 0.3;
const READ_CAP_MS = 400;
const CACHE_MS = 10 * 60 * 1000;

/** Surfaces whose order the ranker controls; personal rails would teach it one visitor's taste. */
export const LEARN_SURFACES = ['home_drops', 'home_sellers', 'home_finds'];

/** Category as stored by the beacon: GMC product types can be long paths, so both sides cut them the same way. */
export const categoryKey = (c: string) => c.replace(/[\u0000-\u001f]/g, '').slice(0, 80);

/** Each recent order of a product lifts its score this much more, within the same clamp as clicks. */
export const ORDER_LIFT = 0.1;
const COUNTRY_REGION: Record<string, string> = { IL: 'il', US: 'us', GB: 'uk', FR: 'fr', DE: 'de', ES: 'es', IT: 'it' };

const clamp = (x: number) => Math.min(BOOST_MAX, Math.max(BOOST_MIN, x));

function beta(prior: number, imps: number, clicks: number) {
  const c = Math.min(clicks, imps);
  return { alpha: prior * PRIOR_STRENGTH + c, beta: (1 - prior) * PRIOR_STRENGTH + (imps - c), c };
}

export function learnFromRows(
  rows: StatRow[],
  region: string,
  day: string,
  categoryOf: Map<string, string> = new Map()
): Learned | null {
  const valid = rows.filter((r) => r.impressions > 0 && Number.isFinite(r.impressions) && Number.isFinite(r.clicks));
  const cats = valid.filter((r) => r.dim === 'category');
  const prods = valid.filter((r) => r.dim === 'product');
  if (!prods.length) return null;

  const base = prods.reduce(
    (a, r) => ({ i: a.i + r.impressions, c: a.c + Math.min(r.clicks, r.impressions) }),
    { i: 0, c: 0 }
  );
  const m0 = (base.c + PRIOR_CTR * PRIOR_STRENGTH) / (base.i + PRIOR_STRENGTH);

  const categories = new Map<string, Posterior>();
  for (const r of cats) categories.set(r.key, posterior(r, m0, m0));
  const learned: Learned = { region, day, baseline: { impressions: base.i, clicks: base.c, ctr: m0 }, categories, products: new Map() };
  for (const r of prods) learned.products.set(r.key, posterior(r, priorFor(learned, categoryOf.get(r.key)), m0));
  return learned;
}

function posterior(r: StatRow, prior: number, m0: number): Posterior {
  const b = beta(prior, r.impressions, r.clicks);
  const ctr = b.alpha / (b.alpha + b.beta);
  return { key: r.key, impressions: r.impressions, clicks: b.c, ctr, boost: clamp(ctr / m0) };
}

function priorFor(learned: Learned, cat: string | undefined): number {
  return (cat && learned.categories.get(categoryKey(cat))?.ctr) || learned.baseline.ctr;
}

function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gamma(shape: number, rand: () => number): number {
  if (shape < 1) return gamma(shape + 1, rand) * Math.pow(rand() || 1e-12, 1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number;
    let v: number;
    do {
      const u1 = rand() || 1e-12;
      x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * rand());
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rand();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

export function sampleBeta(alpha: number, b: number, seed: string): number {
  const rand = rng(seed);
  const x = gamma(alpha, rand);
  return x / (x + gamma(b, rand));
}

/**
 * Score multipliers for a ranked list: 1 exactly for anything we have never measured,
 * so a region with no data ranks byte-for-byte as before.
 */
export function boostsFor(learned: Learned | null, items: Array<{ productId: string; category?: string }>): Map<string, number> {
  const out = new Map<string, number>();
  if (!learned) return out;
  const m0 = learned.baseline.ctr;
  for (const it of items) {
    const p = learned.products.get(it.productId);
    let boost: number | undefined;
    if (p) {
      const own = beta(priorFor(learned, it.category), p.impressions, p.clicks);
      const mean = own.alpha / (own.alpha + own.beta);
      const draw = sampleBeta(own.alpha, own.beta, `${learned.day}:${learned.region}:${it.productId}`);
      boost = clamp((mean + EXPLORE * (draw - mean)) / m0);
    } else {
      const cat = it.category ? learned.categories.get(categoryKey(it.category)) : undefined;
      if (cat) boost = cat.boost;
    }
    const bought = learned.orders?.get(it.productId) ?? 0;
    if (bought > 0) boost = clamp((boost ?? 1) * (1 + ORDER_LIFT * bought));
    if (boost !== undefined) out.set(it.productId, boost);
  }
  return out;
}

/**
 * Decayed order counts per product for a region: the region of the page the order was clicked from,
 * else the ship-to country's region. Invalid (cancelled or refunded) orders do not count.
 */
export function ordersByProduct(
  rows: Array<{ product_id: string; ship_to_country: string; click_path: string | null; age_days: number }>,
  region: string,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) {
    const fromPage = r.click_path ? /^\/([a-z]{2})\//.exec(r.click_path)?.[1] : undefined;
    if ((fromPage || COUNTRY_REGION[r.ship_to_country]) !== region) continue;
    const w = Math.pow(0.5, Math.max(0, r.age_days) / HALF_LIFE_DAYS);
    out.set(r.product_id, (out.get(r.product_id) ?? 0) + w);
  }
  return out;
}

export async function loadOrderRows(sql: Sql) {
  const rows = await sql`
    SELECT product_id, ship_to_country, click_path,
           EXTRACT(EPOCH FROM (now() - created_at)) / 86400 AS age_days
    FROM affiliate_orders
    WHERE status <> 'Invalid' AND created_at > now() - make_interval(days => ${LEARN_WINDOW_DAYS})`;
  return rows.map((r) => ({
    product_id: String(r.product_id),
    ship_to_country: String(r.ship_to_country || ''),
    click_path: r.click_path ? String(r.click_path) : null,
    age_days: Number(r.age_days),
  }));
}

/** Adds what was bought to what was clicked; a region with orders but no click data still learns from the orders. */
export function withOrders(learned: Learned | null, orders: Map<string, number>, region: string, day: string): Learned | null {
  if (!orders.size) return learned;
  const base = learned ?? {
    region, day, baseline: { impressions: 0, clicks: 0, ctr: PRIOR_CTR }, categories: new Map(), products: new Map(),
  };
  return { ...base, orders };
}

type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Array<Record<string, any>>>;

export async function loadStatRows(sql: Sql, region: string, surfaces: string[] = LEARN_SURFACES): Promise<StatRow[]> {
  const rows = await sql`
    SELECT dim, key,
           SUM(impressions * power(0.5, (CURRENT_DATE - day) / ${HALF_LIFE_DAYS}::float))::float AS impressions,
           SUM(clicks * power(0.5, (CURRENT_DATE - day) / ${HALF_LIFE_DAYS}::float))::float AS clicks
    FROM discovery_stats
    WHERE region = ${region}
      AND day > CURRENT_DATE - ${LEARN_WINDOW_DAYS}::int
      AND dim IN ('product', 'category')
      AND surface = ANY(${surfaces}::text[])
    GROUP BY dim, key`;
  return rows.map((r) => ({ dim: String(r.dim), key: String(r.key), impressions: Number(r.impressions), clicks: Number(r.clicks) }));
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function readLearned(sql: Sql, region: string): Promise<Learned | null> {
  const day = today();
  const clicks = loadStatRows(sql, region)
    .then((rows) => learnFromRows(rows, region, day))
    .catch(() => null);
  // The orders table appears with the first order sync; until then this is simply empty.
  const orders = loadOrderRows(sql)
    .then((rows) => ordersByProduct(rows, region))
    .catch(() => new Map<string, number>());
  return Promise.all([clicks, orders]).then(([l, o]) => withOrders(l, o, region, day));
}

function capped<T>(p: Promise<T | null>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((r) => (timer = setTimeout(() => r(null), ms)));
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

/** Never throws, never waits longer than the cap: a slow or missing database means "no learning". */
export async function loadLearned(sql: Sql | null, region: string, capMs = READ_CAP_MS): Promise<Learned | null> {
  return sql ? capped(readLearned(sql, region), capMs) : null;
}

function db(): Sql | null {
  const url = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!url) return null;
  try {
    const { neon } = require('@neondatabase/serverless');
    return neon(url);
  } catch {
    return null;
  }
}

const reads = new Map<string, { at: number; value: Promise<Learned | null> }>();

/** One read per region per instance every few minutes; a read slower than the cap still lands for the next request. */
export function getLearned(region: string, capMs = READ_CAP_MS): Promise<Learned | null> {
  let hit = reads.get(region);
  if (!hit || Date.now() - hit.at > CACHE_MS) {
    const sql = db();
    hit = { at: Date.now(), value: sql ? readLearned(sql, region) : Promise.resolve(null) };
    reads.set(region, hit);
  }
  return capped(hit.value, capMs);
}
