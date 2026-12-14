import { isValidRegion, getRegion } from './regions';
import { SITE_URL } from './seo';
import { sampleBeta } from './discovery-learn';

/**
 * Product cards Shopli places inside partner apps (the Imposketch lobby, the
 * LexiClash teacher Home). Each slot shows one card per topic; within a topic
 * the card rotates between the best-rated products, and the rotation leans
 * towards the products and topics whose cards earn clicks and orders.
 */
export interface SlotTopic {
  id: string;
  query: string;
}

export interface SlotConfig {
  id: string;
  source: string;
  medium: string;
  campaign: string;
  topics: SlotTopic[];
  regions: string[];
  /** Cards must be priced in the region's own currency (the teacher Home formats prices with it). */
  regionCurrency: boolean;
}

export const SLOTS: Record<string, SlotConfig> = {
  imposketch_lobby: {
    id: 'imposketch_lobby',
    source: 'imposketch',
    medium: 'lobby',
    campaign: 'draw_gear',
    topics: [
      { id: 'stylus', query: 'drawing stylus for phone' },
      { id: 'stand', query: 'phone stand for desk' },
      { id: 'tablet', query: 'lcd writing tablet kids' },
    ],
    regions: ['us', 'il', 'fr', 'de', 'es', 'ru'],
    regionCurrency: false,
  },
  lexiclash_teacher: {
    id: 'lexiclash_teacher',
    source: 'lexiclash',
    medium: 'teacher_home',
    campaign: 'supplies',
    topics: [
      { id: 'whiteboards', query: 'kids dry wipe whiteboard' },
      { id: 'timer', query: 'classroom visual timer' },
      { id: 'stickers', query: 'teacher reward stickers' },
      { id: 'letters', query: 'magnetic letters numbers fridge' },
    ],
    regions: ['us', 'il', 'es', 'ru', 'fr', 'de', 'it'],
    regionCurrency: true,
  },
};

export const SLOT_IDS = Object.keys(SLOTS);
/** How many products per topic take turns in the card. */
export const POOL_SIZE = 5;
/** 4.5 stars and up, the bar both partner apps already used. */
export const MIN_RATING = 90;
/** Share of cards that ignore what was learned and show a random candidate, so a product that started badly gets more chances. */
export const EXPLORE = 0.1;
/** Pseudo-views each prior is worth: about this many views before a product's own clicks outweigh its topic's. */
export const PRIOR_STRENGTH = 50;
const PRIOR_CTR = 0.04;
/** Each recent order from a slot click lifts the product's score this much, up to ORDER_CAP. */
export const ORDER_LIFT = 0.5;
const ORDER_CAP = 3;
export const HALF_LIFE_DAYS = 7;
export const WINDOW_DAYS = 28;

export function slotFor(id: unknown): SlotConfig | null {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(SLOTS, id) ? SLOTS[id] : null;
}

export function slotServesRegion(slot: SlotConfig, region: unknown): region is string {
  return typeof region === 'string' && isValidRegion(region) && slot.regions.includes(region);
}

export interface Candidate {
  topic: string;
  productId: string;
  price: number;
  currency: string;
  rating: number;
  orders: number;
  imageUrl: string;
}

export interface SlotCard extends Candidate {
  /** Shopli redirect that records the click and opens the product page. */
  href: string;
  /** 1x1 image that records that the card was shown. */
  seen: string;
}

interface PoolInput {
  id: string;
  price: number;
  currency: string;
  rating: number;
  volume: number;
  imageUrl: string;
}

const isHttps = (v: unknown): v is string => {
  if (typeof v !== 'string') return false;
  try {
    return new URL(v).protocol === 'https:';
  } catch {
    return false;
  }
};

/** The products of one topic that may take turns: well rated, priced, with an image; most ordered first. */
export function topicPool(topic: string, products: PoolInput[], currency: string | null, size = POOL_SIZE): Candidate[] {
  const seen = new Set<string>();
  return products
    .filter((p) => /^\d{6,20}$/.test(p.id) && p.rating >= MIN_RATING && p.price > 0 && isHttps(p.imageUrl) && (!currency || p.currency === currency))
    .filter((p) => !seen.has(p.id) && seen.add(p.id))
    .sort((a, b) => (b.volume || 0) - (a.volume || 0))
    .slice(0, size)
    .map((p) => ({ topic, productId: p.id, price: p.price, currency: p.currency, rating: p.rating, orders: p.volume || 0, imageUrl: p.imageUrl }));
}

export function regionCurrency(slot: SlotConfig, region: string): string | null {
  return slot.regionCurrency ? getRegion(region).currency : null;
}

export interface SlotStats {
  /** Decayed views and clicks per topic and per product. */
  topics: Map<string, { impressions: number; clicks: number }>;
  products: Map<string, { impressions: number; clicks: number }>;
  /** Decayed orders per product, credited to the product whose slot card led to the buy click. */
  orders: Map<string, number>;
}

export const emptyStats = (): SlotStats => ({ topics: new Map(), products: new Map(), orders: new Map() });

interface Beta {
  alpha: number;
  beta: number;
}

function posterior(prior: number, s: { impressions: number; clicks: number } | undefined): Beta {
  const imps = Math.max(0, s?.impressions ?? 0);
  const clicks = Math.min(Math.max(0, s?.clicks ?? 0), imps);
  return { alpha: prior * PRIOR_STRENGTH + clicks, beta: (1 - prior) * PRIOR_STRENGTH + imps - clicks };
}

const mean = (b: Beta) => b.alpha / (b.alpha + b.beta);

function baseline(stats: SlotStats): number {
  let i = 0;
  let c = 0;
  for (const s of stats.topics.values()) {
    i += s.impressions;
    c += Math.min(s.clicks, s.impressions);
  }
  return (c + PRIOR_CTR * PRIOR_STRENGTH) / (i + PRIOR_STRENGTH);
}

export type Rand = () => number;

/**
 * One card per topic, topics ordered by their sampled appeal. Within a topic each
 * product gets a draw from its click-through posterior (its topic's rate is the prior),
 * lifted by orders; the best draw shows. A product nobody has seen draws from the prior,
 * so new products keep getting turns, and EXPLORE of the cards are picked at random.
 */
export function pickCards(pool: Candidate[], stats: SlotStats, rand: Rand = Math.random): Candidate[] {
  const m0 = baseline(stats);
  const seed = () => String(rand());
  const byTopic = new Map<string, Candidate[]>();
  for (const c of pool) byTopic.set(c.topic, [...(byTopic.get(c.topic) || []), c]);

  const picks: Array<{ card: Candidate; score: number }> = [];
  for (const [topic, cands] of byTopic) {
    const t = posterior(m0, stats.topics.get(topic));
    const topicPrior = mean(t);
    let card: Candidate;
    if (rand() < EXPLORE) {
      card = cands[Math.min(cands.length - 1, Math.floor(rand() * cands.length))];
    } else {
      let best = -1;
      card = cands[0];
      for (const c of cands) {
        const b = posterior(topicPrior, stats.products.get(c.productId));
        const lift = 1 + ORDER_LIFT * Math.min(ORDER_CAP, stats.orders.get(c.productId) ?? 0);
        const score = sampleBeta(b.alpha, b.beta, seed()) * lift;
        if (score > best) {
          best = score;
          card = c;
        }
      }
    }
    picks.push({ card, score: sampleBeta(t.alpha, t.beta, seed()) });
  }
  return picks.sort((a, b) => b.score - a.score).map((p) => p.card);
}

export function slotQuery(slot: SlotConfig, topic: string, productId: string, region: string): string {
  return new URLSearchParams({ s: slot.id, t: topic, p: productId, r: region }).toString();
}

export function toSlotCard(slot: SlotConfig, c: Candidate, region: string, site = SITE_URL): SlotCard {
  const q = slotQuery(slot, c.topic, c.productId, region);
  return { ...c, href: `${site}/api/slots/go?${q}`, seen: `${site}/api/slots/seen?${q}` };
}

/** Where a slot click lands: the product page, tagged so the visit reads as coming from the partner app. */
export function landingPath(slot: SlotConfig, topic: string, productId: string, region: string): string {
  const utm = new URLSearchParams({ utm_source: slot.source, utm_medium: slot.medium, utm_campaign: slot.campaign, utm_content: topic });
  return `/${region}/product/${productId}?${utm}`;
}

export interface SlotEvent {
  slot: SlotConfig;
  topic: string;
  productId: string;
  region: string;
}

/** A seen or go request's parameters, or null when any of them is not one this slot serves. */
export function parseSlotEvent(q: Record<string, unknown>): SlotEvent | null {
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);
  const slot = slotFor(one(q.s));
  if (!slot) return null;
  const region = one(q.r);
  const topic = one(q.t);
  const productId = one(q.p);
  if (!slotServesRegion(slot, region)) return null;
  if (typeof topic !== 'string' || !slot.topics.some((t) => t.id === topic)) return null;
  if (typeof productId !== 'string' || !/^\d{6,20}$/.test(productId)) return null;
  return { slot, topic, productId, region };
}

/** Cookie the go redirect sets, so a buy click on the product page can be traced back to the slot. */
export const SLOT_COOKIE = 'shopli_slot';
export const SLOT_COOKIE_DAYS = 7;

export function slotFromCookie(cookies: Partial<Record<string, string>> | undefined): string | null {
  const v = cookies?.[SLOT_COOKIE];
  return v && slotFor(v) ? v : null;
}

type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Array<Record<string, any>>>;

export function statsFromRows(
  rows: Array<{ dim: string; key: string; impressions: number; clicks: number }>,
  orderRows: Array<{ product_id: string; age_days: number }>,
): SlotStats {
  const out = emptyStats();
  for (const r of rows) {
    const s = { impressions: Number(r.impressions) || 0, clicks: Number(r.clicks) || 0 };
    if (r.dim === 'topic') out.topics.set(r.key, s);
    else if (r.dim === 'product') out.products.set(r.key, s);
  }
  for (const o of orderRows) {
    const w = Math.pow(0.5, Math.max(0, Number(o.age_days) || 0) / HALF_LIFE_DAYS);
    out.orders.set(o.product_id, (out.orders.get(o.product_id) ?? 0) + w);
  }
  return out;
}

export async function loadSlotStats(sql: Sql, slot: string): Promise<SlotStats> {
  const rows = await sql`
    SELECT dim, key,
           SUM(impressions * power(0.5, (CURRENT_DATE - day) / ${HALF_LIFE_DAYS}::float))::float AS impressions,
           SUM(clicks * power(0.5, (CURRENT_DATE - day) / ${HALF_LIFE_DAYS}::float))::float AS clicks
    FROM discovery_stats
    WHERE surface = ${slot} AND day > CURRENT_DATE - ${WINDOW_DAYS}::int AND dim IN ('topic', 'product')
    GROUP BY dim, key`.catch(() => []);
  // An order counts for the slot when the buy click it was matched to carried the slot cookie.
  const orders = await sql`
    SELECT c.product_id, EXTRACT(EPOCH FROM (now() - o.created_at)) / 86400 AS age_days
    FROM affiliate_orders o
    JOIN affiliate_clicks c
      ON c.path = o.click_path AND abs(EXTRACT(EPOCH FROM (c.clicked_at - o.click_at))) < 1
    WHERE c.via = ${slot} AND o.status <> 'Invalid' AND o.created_at > now() - make_interval(days => ${WINDOW_DAYS})`.catch(() => []);
  return statsFromRows(
    rows.map((r) => ({ dim: String(r.dim), key: String(r.key), impressions: Number(r.impressions), clicks: Number(r.clicks) })),
    orders.map((r) => ({ product_id: String(r.product_id), age_days: Number(r.age_days) })),
  );
}
