/**
 * Which topics to write about next, per region.
 *
 * Three readings, all recorded by our own crons, are joined on a topic
 * keyword:
 * - search: the daily Google Trends scan (`trend_signals`), where a keyword
 *   that jumps after flat days is "starting";
 * - sales: AliExpress order counts we snapshot daily
 *   (`product_volume_snapshots`), compared this week against last week, so a
 *   product that suddenly sells faster counts even when it is not a best seller;
 * - buyers: what our own visitors clicked out to and bought
 *   (`affiliate_clicks`, `affiliate_orders`), which scales a topic up or down.
 *
 * A topic we already have a guide for is marked `refresh` instead of `write`.
 * Everything here is pure; `lib/trend-radar-store.ts` reads the tables.
 */

export interface SearchReading {
  geo: string;
  keyword: string;
  /** Interest against the anchor keyword over the last four days. */
  level: number;
  /** Last two days against everything before the last four. */
  growth: number;
  /** True on the day it jumped after flat days. */
  starting?: boolean;
  /** ISO date of the reading. */
  seenOn: string;
}

export interface SalesReading {
  region: string;
  productId: string;
  title: string;
  /** Units per day over the last seven days. */
  perDayNow: number;
  /** Units per day over the seven days before that. */
  perDayBefore: number;
}

export interface BuyerReading {
  region: string;
  title: string;
  clicks: number;
  orders: number;
}

export interface Coverage {
  /** Blog slug or collection path that already answers the topic. */
  path: string;
  keywords: string[];
  regions?: string[];
}

export type RadarAction = 'write' | 'refresh' | 'watch';

export interface RadarTopic {
  topic: string;
  region: string;
  score: number;
  action: RadarAction;
  coveredBy: string | null;
  search: { growth: number; level: number; startedOn: string | null } | null;
  sales: { products: number; perDayNow: number; perDayBefore: number; topProductId: string | null };
  buyers: { clicks: number; orders: number; boost: number };
  /** Plain reasons, for the admin view and the writer. */
  why: string[];
}

/**
 * Keyword geo to site region. EU is ours, not Google's: the /eu site takes visitors from every
 * country without its own region (Sweden, Australia, Hungary), and no Google feed covers them.
 */
export const GEO_REGION: Record<string, string> = { US: 'us', GB: 'uk', DE: 'de', IL: 'il', FR: 'fr', ES: 'es', IT: 'it', EU: 'eu' };

/** The geos Google and YouTube publish trends for. */
export const FEED_GEOS = Object.keys(GEO_REGION).filter((g) => g !== 'EU');

/** Sales speed-ups this small are noise at AliExpress order counts. */
export const MIN_UNITS_PER_DAY = 5;
/** This week has to beat last week by this much to count as a jump. */
export const SALES_JUMP = 1.5;
export const BOOST_MIN = 0.8;
export const BOOST_MAX = 1.6;
/** Clicks a topic needs before its own click share outweighs the average. */
const PRIOR_CLICKS = 5;
/** An order is worth this many clicks: it is what the site is paid for. */
export const ORDER_WEIGHT = 5;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9֐-׿Ѐ-ӿ]+/g, ' ')
    .trim();

const words = (s: string) => norm(s).split(' ').filter(Boolean);

/** A plural "s" on either side still matches: "squishies" -> "squishy" is handled by stem. */
const stem = (w: string) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/**
 * The most specific topic keyword whose every word is in the title.
 * "Mochi Squishy Toy Cat" matches "mochi squishy" over "squishy".
 */
export function topicOf(title: string, topics: string[]): string | null {
  const have = new Set(words(title).map(stem));
  let best: string | null = null;
  let bestLen = 0;
  for (const t of topics) {
    const need = words(t).map(stem);
    if (!need.length || !need.every((w) => have.has(w))) continue;
    const len = need.join(' ').length;
    if (len > bestLen) {
      best = t;
      bestLen = len;
    }
  }
  return best;
}

/** The guide or collection that already answers `topic` in `region`, if any. */
export function coveredBy(topic: string, region: string, coverage: Coverage[]): string | null {
  const t = norm(topic);
  for (const c of coverage) {
    if (c.regions && !c.regions.includes(region)) continue;
    if (c.keywords.some((k) => {
      const kk = norm(k);
      return kk === t || topicOf(k, [topic]) === topic;
    })) return c.path;
  }
  return null;
}

/**
 * Buyer boost: a topic's clicks and orders against the region's average per
 * topic, smoothed so a topic with one click does not jump to the top.
 */
export function buyerBoost(weighted: number, averagePerTopic: number): number {
  const avg = Math.max(averagePerTopic, 0.01);
  const ratio = (weighted + PRIOR_CLICKS * avg) / (PRIOR_CLICKS * avg + avg);
  return Math.round(Math.min(BOOST_MAX, Math.max(BOOST_MIN, ratio)) * 1000) / 1000;
}

interface Acc {
  search: RadarTopic['search'];
  products: number;
  perDayNow: number;
  perDayBefore: number;
  top: { id: string; jump: number } | null;
  clicks: number;
  orders: number;
}

/**
 * Rank topics for one region. `topics` is the keyword list the scan reads,
 * so a product title can only join a topic someone is searching for, and a
 * keyword taken off the list stops ranking on its old search readings.
 */
export function rankTopics(input: {
  region: string;
  topics: string[];
  search: SearchReading[];
  sales: SalesReading[];
  buyers: BuyerReading[];
  coverage: Coverage[];
  limit?: number;
}): RadarTopic[] {
  const { region, topics } = input;
  const listed = new Set(topics);
  const acc = new Map<string, Acc>();
  const get = (t: string) => {
    let a = acc.get(t);
    if (!a) {
      a = { search: null, products: 0, perDayNow: 0, perDayBefore: 0, top: null, clicks: 0, orders: 0 };
      acc.set(t, a);
    }
    return a;
  };

  // Latest reading per keyword, remembering the first day it started.
  const byKeyword = new Map<string, SearchReading[]>();
  for (const s of input.search) {
    if (GEO_REGION[s.geo] !== region || !listed.has(s.keyword)) continue;
    byKeyword.set(s.keyword, [...(byKeyword.get(s.keyword) ?? []), s]);
  }
  for (const [keyword, rows] of byKeyword) {
    const sorted = [...rows].sort((a, b) => a.seenOn.localeCompare(b.seenOn));
    const last = sorted[sorted.length - 1];
    const started = sorted.filter((r) => r.starting).pop();
    get(keyword).search = { growth: last.growth, level: last.level, startedOn: started ? started.seenOn : null };
  }

  for (const s of input.sales) {
    if (s.region !== region) continue;
    const t = topicOf(s.title, topics);
    if (!t) continue;
    const a = get(t);
    a.products++;
    a.perDayNow += s.perDayNow;
    a.perDayBefore += s.perDayBefore;
    const jump = s.perDayNow - s.perDayBefore;
    if (!a.top || jump > a.top.jump) a.top = { id: s.productId, jump };
  }

  for (const b of input.buyers) {
    if (b.region !== region) continue;
    const t = topicOf(b.title, topics);
    if (!t) continue;
    const a = get(t);
    a.clicks += b.clicks;
    a.orders += b.orders;
  }

  const weighted = (a: Acc) => a.clicks + ORDER_WEIGHT * a.orders;
  const withBuyers = [...acc.values()].filter((a) => weighted(a) > 0);
  const avg = withBuyers.length ? withBuyers.reduce((n, a) => n + weighted(a), 0) / withBuyers.length : 0;

  const out: RadarTopic[] = [];
  for (const [topic, a] of acc) {
    const why: string[] = [];
    let momentum = 0;

    if (a.search) {
      const g = a.search.growth;
      if (a.search.startedOn) {
        momentum += 2 + Math.log2(Math.max(g, 1));
        why.push(`Searches started rising on ${a.search.startedOn}, now ${g.toFixed(1)}x the weeks before`);
      } else if (g >= 1.5 && a.search.level >= 0.03) {
        momentum += Math.log2(g);
        why.push(`Searches at ${g.toFixed(1)}x the weeks before`);
      }
    }

    const jumped = a.perDayNow >= MIN_UNITS_PER_DAY && a.perDayNow >= SALES_JUMP * Math.max(a.perDayBefore, 1);
    if (jumped) {
      momentum += 1 + Math.log2(a.perDayNow / Math.max(a.perDayBefore, 1));
      why.push(`${a.products} listing${a.products === 1 ? '' : 's'} selling ${Math.round(a.perDayNow)} a day, up from ${Math.round(a.perDayBefore)} the week before`);
    }

    // A topic with no visitor history yet is neutral: a new trend has none, and that is the point.
    const boost = avg > 0 && weighted(a) > 0 ? buyerBoost(weighted(a), avg) : 1;
    if (a.orders) why.push(`${a.orders} order${a.orders === 1 ? '' : 's'} from our visitors in 28 days`);
    else if (a.clicks) why.push(`${a.clicks} buy click${a.clicks === 1 ? '' : 's'} from our visitors in 28 days`);

    // Buyers alone, with nothing rising, is a topic to keep, not a trend.
    if (momentum === 0 && !a.orders) continue;
    const covered = coveredBy(topic, region, input.coverage);
    const action: RadarAction = momentum === 0 ? 'watch' : covered ? 'refresh' : 'write';
    if (covered) why.push(`Already covered by ${covered}`);

    out.push({
      topic,
      region,
      score: Math.round((momentum || 0.5) * boost * 100) / 100,
      action,
      coveredBy: covered,
      search: a.search,
      sales: { products: a.products, perDayNow: Math.round(a.perDayNow * 10) / 10, perDayBefore: Math.round(a.perDayBefore * 10) / 10, topProductId: a.top?.id ?? null },
      buyers: { clicks: a.clicks, orders: a.orders, boost },
      why,
    });
  }

  return out.sort((x, y) => y.score - x.score).slice(0, input.limit ?? 20);
}
