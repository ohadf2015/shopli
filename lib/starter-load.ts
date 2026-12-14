import { getFeedPool, offerPrice } from './feed-load';
import { honestDrop, pricedLikeProductPage } from './home-props';
import { getRegion, localCurrency, type RegionCode } from './regions';
import { PRICE_PAGE_CACHE } from './cache';
import { feedCopy } from './feed-copy';
import type { HubFallback } from './starter-deals';
import type { HomeCard } from './home-markdown';
import type { Pick } from './picks';

const POOL_DEADLINE_MS = 2000;
const PRICE_DEADLINE_MS = 2500;
/** Fewer rising products than this is not a list, so the hub shows today's picks instead. */
export const MIN_RISING = 4;

/** Drops first, then the rest in the order they were ranked. The prices are still the recorded ones: see confirmPrices. */
function starterCards(picks: Pick[], lang: string): HomeCard[] {
  const t = feedCopy(lang);
  const locale = lang === 'he' ? 'he-IL' : lang;
  const usable = picks.filter((p) => p.productId && p.title && p.imageUrl && p.price > 0);
  const isDrop = (p: Pick) => p.reason === 'price_drop' && Math.round(p.dropPct) > 0 && !!p.priceMedian;
  const ordered = [...usable.filter(isDrop), ...usable.filter((p) => !isDrop(p))];
  return ordered.map((p): HomeCard => {
    const base = { productId: p.productId, title: p.title, imageUrl: p.imageUrl, price: p.price, stars: 0 };
    if (isDrop(p)) return { ...base, why: '', badge: `−${Math.round(p.dropPct)}%`, tone: 'drop', usual: p.priceMedian as number };
    const perDay = Math.round(p.recentPerDay || 0);
    return { ...base, why: perDay > 0 ? t.soldDay(perDay.toLocaleString(locale), perDay) : '', badge: '', tone: 'hot' };
  });
}

type Lookup = (id: string, region: RegionCode) => Promise<number | undefined>;

interface Options {
  pool?: (region: string) => Promise<Pick[]>;
  lookup?: Lookup;
  poolMs?: number;
  priceMs?: number;
}

/**
 * Cards at the price their product page shows, by the home page's own check. A
 * drop is kept only when that price confirms it. Without a confirmed price, a drop
 * is left out, and any other card stays only while the lookups as a whole are down.
 */
export async function confirmPrices(region: RegionCode, cards: HomeCard[], lookup: Lookup = offerPrice, priceMs = PRICE_DEADLINE_MS) {
  const priced = await pricedLikeProductPage(region, cards, lookup, priceMs);
  const kept = priced.cards.map((c, i) => {
    if (priced.verified[i]) return honestDrop(c);
    return priced.checked || c.tone === 'drop' ? null : c;
  });
  return { cards: kept.filter((c): c is HomeCard => c !== null), checked: priced.checked };
}

/** The ranked pool, or nothing once the cap passes; the read goes on and is kept for the next request. */
async function poolWithin(region: string, read: (region: string) => Promise<Pick[]>, ms: number): Promise<Pick[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cap = new Promise<Pick[]>((resolve) => { timer = setTimeout(() => resolve([]), ms); });
  return Promise.race([read(region).catch(() => [] as Pick[]), cap]).finally(() => clearTimeout(timer));
}

const toCards = (region: string, picks: Pick[]) =>
  starterCards(picks, getRegion(region).lang || 'en').map((c) => ({ ...c, title: localCurrency(c.title, region) }));

/** Today's picks for an empty wishlist or compare page. Prices a few spares, since some drops will not hold. */
export async function loadStarter(region: RegionCode, size = 4, { pool = getFeedPool, lookup, poolMs = POOL_DEADLINE_MS, priceMs }: Options = {}) {
  const picks = (await poolWithin(region, pool, poolMs)).slice(0, size * 3);
  const priced = await confirmPrices(region, toCards(region, picks), lookup, priceMs);
  return { ...priced, cards: priced.cards.slice(0, size) };
}

/** What the trend hub lists without trend pages: rising products if enough hold up, else today's picks. One read, one round of prices. */
export async function loadHubFallback(
  region: RegionCode,
  size = 8,
  { pool = getFeedPool, lookup, poolMs = POOL_DEADLINE_MS, priceMs }: Options = {}
): Promise<{ mode: HubFallback; cards: HomeCard[]; checked: boolean }> {
  const all = await poolWithin(region, pool, poolMs);
  const surging = all.filter((p) => p.reason === 'surging').slice(0, size);
  const rising = new Set(surging.map((p) => p.productId));
  const picks = [...surging, ...all.slice(0, size).filter((p) => !rising.has(p.productId))];
  const { cards, checked } = await confirmPrices(region, toCards(region, picks), lookup, priceMs);
  const risers = cards.filter((c) => rising.has(c.productId));
  if (risers.length >= MIN_RISING) return { mode: 'rising', cards: risers, checked };
  return { mode: cards.length ? 'picks' : 'empty', cards: cards.slice(0, size), checked };
}

/** The hub is kept for an hour only when its trend pages were read; a failed read or unchecked prices are retried within a minute. */
export function hubCache({ pages, failed, checked }: { pages: number; failed: boolean; checked: boolean }): string {
  if (failed) return 'public, s-maxage=60, must-revalidate';
  if (pages) return 'public, s-maxage=3600, stale-while-revalidate=86400';
  return checked ? PRICE_PAGE_CACHE : 'public, s-maxage=60, must-revalidate';
}
