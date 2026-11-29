import { passesFeaturedGate, qualityScore } from './quality';

export type PoolKind = 'bestsellers' | 'bigsave' | 'brands';
export const POOL_ORDER: PoolKind[] = ['bestsellers', 'bigsave', 'brands'];

export interface CampaignPool {
  kind: PoolKind;
  /** Exact promo name, the key `featuredpromo.products.get` takes. */
  promoName: string;
}

export interface Campaign {
  /** "Black/Super Friday", as AliExpress names it. */
  name: string;
  startMs: number;
  /** Exclusive: the first millisecond after the last sale day. */
  endMs: number;
  pools: CampaignPool[];
}

const DAY_MS = 86400000;
/** An upcoming campaign further out than this is an old pool AliExpress forgot to remove. */
const UPCOMING_WINDOW_MS = 45 * DAY_MS;
const CAMPAIGN_RE = /^(\d{2})(\d{2})-(\d{2})(\d{2})\s+(.+?)\s+-\s+(.+)$/;

function poolKind(label: string): PoolKind | null {
  const l = label.toLowerCase();
  if (l.includes('bestseller')) return 'bestsellers';
  if (l.includes('big save')) return 'bigsave';
  if (l.includes('brand')) return 'brands';
  return null;
}

function validDay(month: number, day: number): boolean {
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

/**
 * Sale names carry no year, only MMDD-MMDD, and AliExpress does not say which
 * zone they are in. Days are read as UTC days. The occurrence chosen is the one
 * running now, else the next one to start within UPCOMING_WINDOW_MS, else the
 * latest one already over.
 */
export function campaignWindow(name: string, nowMs: number): { startMs: number; endMs: number } | null {
  const m = CAMPAIGN_RE.exec(name.trim());
  if (!m) return null;
  const [sm, sd, em, ed] = [m[1], m[2], m[3], m[4]].map(Number);
  if (!validDay(sm, sd) || !validDay(em, ed)) return null;
  const wraps = em * 100 + ed < sm * 100 + sd;
  const year = new Date(nowMs).getUTCFullYear();
  const windows = [year - 1, year, year + 1].map((y) => ({
    startMs: Date.UTC(y, sm - 1, sd),
    endMs: Date.UTC(wraps ? y + 1 : y, em - 1, ed) + DAY_MS,
  }));
  return windows.find((w) => w.startMs <= nowMs && nowMs < w.endMs)
    || windows.find((w) => w.startMs > nowMs && w.startMs - nowMs <= UPCOMING_WINDOW_MS)
    || windows.filter((w) => w.endMs <= nowMs).pop()
    || null;
}

/** Groups "MMDD-MMDD Name - Pool" promos into campaigns. Everything else (B2B and dropshipper pools) is ignored. */
export function parseCampaigns(promoNames: string[], nowMs: number): Campaign[] {
  const byKey = new Map<string, Campaign>();
  for (const promoName of promoNames) {
    const m = CAMPAIGN_RE.exec(promoName.trim());
    const kind = m && poolKind(m[6]);
    const win = kind ? campaignWindow(promoName, nowMs) : null;
    if (!m || !kind || !win) continue;
    const key = `${m[1]}${m[2]}-${m[3]}${m[4]} ${m[5]}`;
    const c = byKey.get(key) || { name: m[5], ...win, pools: [] };
    if (!c.pools.some((p) => p.kind === kind)) c.pools.push({ kind, promoName: promoName.trim() });
    byKey.set(key, c);
  }
  return [...byKey.values()]
    .map((c) => ({ ...c, pools: POOL_ORDER.flatMap((k) => c.pools.filter((p) => p.kind === k)) }))
    .sort((a, b) => a.startMs - b.startMs);
}

export function activeCampaigns(campaigns: Campaign[], nowMs: number): Campaign[] {
  return campaigns.filter((c) => c.startMs <= nowMs && nowMs < c.endMs);
}

export function nextCampaign(campaigns: Campaign[], nowMs: number): Campaign | null {
  return campaigns.find((c) => c.startMs > nowMs && c.startMs - nowMs <= UPCOMING_WINDOW_MS) || null;
}

/** Seconds until the page would change on its own: a sale ending or starting. */
export function secondsToNextBoundary(campaigns: Campaign[], nowMs: number): number | null {
  const next = campaigns
    .flatMap((c) => [c.startMs, c.endMs])
    .filter((t) => t > nowMs)
    .sort((a, b) => a - b)[0];
  return next == null ? null : Math.max(1, Math.floor((next - nowMs) / 1000));
}

/** At most 15 minutes, and never past the moment a sale starts or ends. */
export function salesCacheControl(boundarySeconds: number | null): string {
  const maxAge = Math.min(900, boundarySeconds ?? 900);
  const swr = Math.max(0, Math.min(600, (boundarySeconds ?? 1500) - maxAge));
  return `public, s-maxage=${maxAge}, stale-while-revalidate=${swr}`;
}

// AliExpress first-level / second-level category ids. Ids, not names: names come back in the request language.
const DENY_FIRST = new Set([
  '202216001', // Industrial & Business
  '502', // Electronic Components & Supplies
  '200165144', // Hair Extensions & Wigs
]);
const DENY_SECOND = new Set([
  '201084002', // Mobile Phone Parts
  '202196002', // Walkie Talkie Accessories & Parts
  '201248902', // Dental Supplies
  '200001355', // Health Care
  '100000039', // Home Appliance Parts
  '201902401', // Car Wear Parts
  '1440', // Welding Equipment
  '100007485', // Tools Packaging
  '200001479', // Jewelry Packaging & Display
  '100007188', // Metal Processing Equipment
  '5', // Electrical Equipment & Supplies
]);
const DENY_TEXT = /\b(sex|sex toys?|adult toys?|vibrators?|dildos?|erotic|dental|medical|industrial|wholesale|replacement (screen|lcd)|spare parts?)\b|\blcd (screen|display) for\b/i;

export interface CurationInput {
  id: string;
  sku?: string;
  title: string;
  originalTitle?: string;
  rating?: number;
  volume?: number;
  categoryIds?: string[];
}

export const CAMPAIGN_MIN_RATE = 94;
export const CAMPAIGN_MIN_VOLUME = 100;
export const POOL_CAP = 12;
/** A pool with fewer picks than this is hidden rather than shown half empty. */
export const POOL_MIN = 4;

export function deniedCategory(p: CurationInput): boolean {
  const [first, second] = p.categoryIds || [];
  if (first && DENY_FIRST.has(first)) return true;
  if (second && DENY_SECOND.has(second)) return true;
  return DENY_TEXT.test(p.originalTitle || p.title);
}

/** Rated 94%+ with 100+ orders; products at the featured bar (1,000+ orders) first. */
export function curatePool<T extends CurationInput>(items: T[], seen: Set<string>, cap = POOL_CAP): T[] {
  const ranked = items
    .filter((p) => (p.rating ?? 0) >= CAMPAIGN_MIN_RATE && (p.volume ?? 0) >= CAMPAIGN_MIN_VOLUME && !deniedCategory(p))
    .sort((a, b) => Number(passesFeaturedGate(b)) - Number(passesFeaturedGate(a)) || qualityScore(b) - qualityScore(a));
  const out: T[] = [];
  for (const p of ranked) {
    if (out.length >= cap) break;
    const keys = [p.id, p.sku, titleKey(p.originalTitle || p.title)].filter(Boolean) as string[];
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    out.push(p);
  }
  return out;
}

function titleKey(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').slice(0, 6).join(' ');
}
