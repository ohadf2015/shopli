import crypto from 'crypto';
import { rankForFeature } from './quality';
import { waitUntil } from '@vercel/functions';
import { answeredWithout, cacheKey, missKey, readApiCache, writeApiCache, writeApiMiss } from './api-cache';
import { getHebrewTitles } from './hebrew-titles';
import { cleanTitle } from './titles';
import { isLivePromo, type PromoCode } from './promo-code';
import { joinLookups, OFFERS_PER_CALL } from './join-lookups';
import { keepLinkable, keepLinkableWithin } from './linkable';
import { backoffMs, countCall, currentSweep, isLimitError, refusedForNow, STOPPED, sweepMayCall } from './ali-limiter';
import { rememberedLinks, rememberLinks } from './buy-links';
import { toPublicProduct } from './public-product';
import { currentCopies } from './product-copy';
import { storedFirst } from './wanted-prices';
import { dropPriceOutliers, keepFitting, pickDistinct, slotMatches, type SlotRule } from './slot-match';

const REGION_MAP: Record<string, { language: string; currency: string; shipToCountry: string }> = {
  il: { language: 'HE', currency: 'ILS', shipToCountry: 'IL' },
  eu: { language: 'EN', currency: 'EUR', shipToCountry: 'FR' },
  us: { language: 'EN', currency: 'USD', shipToCountry: 'US' },
  uk: { language: 'EN', currency: 'GBP', shipToCountry: 'GB' },
  fr: { language: 'FR', currency: 'EUR', shipToCountry: 'FR' },
  de: { language: 'DE', currency: 'EUR', shipToCountry: 'DE' },
  es: { language: 'ES', currency: 'EUR', shipToCountry: 'ES' },
  it: { language: 'IT', currency: 'EUR', shipToCountry: 'IT' },
  // Russian-language Israel (regions.ts): ILS, ships to IL. Without this entry it
  // fell through to the EU default and priced every product in EUR under a ₪ header.
  ru: { language: 'RU', currency: 'ILS', shipToCountry: 'IL' },
};

const ALIE_KEY = process.env.ALIEXPRESS_APP_KEY || '';
const ALIE_SECRET = process.env.ALIEXPRESS_APP_SECRET || '';
/**
 * Our affiliate tracking id. There is no default: a made-up id would credit
 * nobody (or someone else), so without one we ask for no promotion links and
 * every exit goes through /api/go, which says so in the logs.
 */
const TRACKING_ID = process.env.ALIEXPRESS_TRACKING_ID || '';

/** True when promotion links can be issued (key, secret and tracking id all set). */
export function canIssuePromotionLinks(): boolean {
  return Boolean(ALIE_KEY && ALIE_SECRET && TRACKING_ID);
}

function getTimestamp(): string {
  const now = new Date();
  return now.getUTCFullYear().toString()
    + String(now.getUTCMonth() + 1).padStart(2, '0')
    + String(now.getUTCDate()).padStart(2, '0')
    + String(now.getUTCHours()).padStart(2, '0')
    + String(now.getUTCMinutes()).padStart(2, '0')
    + String(now.getUTCSeconds()).padStart(2, '0') + '000';
}

function signParams(params: Record<string, string>, secret: string): string {
  const keys = Object.keys(params).sort();
  return crypto.createHash('md5').update(secret + keys.map(k => k + params[k]).join('') + secret, 'utf8').digest('hex').toUpperCase();
}

const API_URL = 'https://api-sg.aliexpress.com/sync';

const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
});

// The affiliate API rate-limits per app key, not per connection, and it bans on
// burst. A page like /trending fans out one search per category at once, which
// is self-inflicted 429s. Measured 2026-11-09: 14 concurrent searches all
// returned products with no ApiCallLimit, and at 4 in flight a 10-category
// trending render queued into 3 waves of ~3s (13s cold). 10 clears it in one.
const MAX_IN_FLIGHT = 10;
/** Per attempt. The API answers in well under a second when it answers at all. */
const API_TIMEOUT_MS = 3500;
let inFlight = 0;
const waiting: Array<() => void> = [];

async function acquire(signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  if (inFlight < MAX_IN_FLIGHT) {
    inFlight++;
    return;
  }
  await new Promise<void>((resolve, reject) => {
    waiting.push(resolve);
    signal?.addEventListener('abort', () => {
      const place = waiting.indexOf(resolve);
      if (place < 0) return;
      waiting.splice(place, 1);
      reject(signal.reason);
    }, { once: true });
  });
  inFlight++;
}

function release(): void {
  inFlight--;
  waiting.shift()?.();
}

/**
 * One signed call to the affiliate API, retried past the rate limiter.
 *
 * Measured 2026-08-09: ~10% of calls return
 * `{"error_response":{"code":"ApiCallLimit","msg":"...this ban will last 1 seconds"}}`
 * instead of products — sequentially, so it is the app key's own quota, not our
 * concurrency. Every caller read that empty result as "no such product", and the
 * pages then froze it at the CDN for up to an hour, which is what turned live
 * products into "Product not found". The ban is measured in seconds, so waiting
 * it out costs one slow request and keeps the page.
 *
 * The timestamp is part of the signature, so each attempt is re-signed.
 *
 * One retry, not several: the ban the API actually reports is one second, so a
 * single wait covers the evidence. Deeper retries would multiply against the
 * in-flight cap and put seconds of sleep on a page's worst case. Background
 * jobs also pause and stop together when refused (lib/ali-limiter.ts).
 */
// Background refreshes share the in-flight slots, so they are capped below MAX_IN_FLIGHT to leave room for renders.
const MAX_BACKGROUND_REFRESHES = 3;
const refreshing = new Set<string>();

function refreshBehind(key: string, refresh: () => Promise<unknown>): void {
  if (refreshing.size >= MAX_BACKGROUND_REFRESHES || refreshing.has(key)) return;
  refreshing.add(key);
  waitUntil(refresh().catch(() => undefined).finally(() => refreshing.delete(key)));
}

// A shared call that fails leaves a whole row of cards unpriced, so it gets one more try.
const joinedLookup = () => joinLookups((params) => callApiLive(params, params.product_ids.includes(',') ? 3 : 2));
const lookUpOne = joinedLookup();
// Kept apart, so a page view never shares the call of a sweep that has been told to stop.
const lookUpOneInSweep = joinedLookup();

async function callApi(params: Record<string, string>, attempts = 2, beforeLive?: (key: string) => Promise<any>, signal?: AbortSignal): Promise<any> {
  // An empty tracking id is not sent at all, rather than signed as "".
  if (params.tracking_id === '') {
    const { tracking_id: _unset, ...rest } = params;
    params = rest;
  }
  const key = cacheKey(params);
  const stored = key ? await readApiCache(key, params.method) : null;
  const refresh = async () => {
    const oneProduct = params.method === 'aliexpress.affiliate.productdetail.get' && /^\d+$/.test(params.product_ids || '');
    const data = await (oneProduct && !signal ? (currentSweep() ? lookUpOneInSweep : lookUpOne)(params) : callApiLive(params, attempts, signal));
    if (key) await writeApiCache(key, params.method, data);
    return data;
  };
  if (stored?.fresh) return stored.body;
  if (stored) {
    if (key) refreshBehind(key, refresh);
    return stored.body;
  }
  return (key && (await beforeLive?.(key))) || refresh();
}

async function callApiLive(params: Record<string, string>, attempts: number, signal?: AbortSignal): Promise<any> {
  if (!(await sweepMayCall())) return STOPPED;
  await acquire(signal);
  let holding = true;
  try {
    let last: any = null;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const signed: Record<string, string> = { ...params, timestamp: getTimestamp() };
      signed.sign = signParams(signed, ALIE_SECRET);
      try {
        // Bounded: an API call that hangs used to hold the whole page render
        // (and an in-flight slot) for as long as the socket stayed open.
        const res = await fetch(API_URL + '?' + new URLSearchParams(signed), {
          signal: signal ?? AbortSignal.timeout(API_TIMEOUT_MS),
        });
        const data = await res.json();
        countCall(params.method, isLimitError(data));
        if (!data?.error_response) return data;
        last = data;
      } catch {
        last = null;
      }
      if (isLimitError(last) && refusedForNow()) break;
      if (attempt < attempts - 1) {
        signal?.throwIfAborted();
        release();
        holding = false;
        await sleep(backoffMs(attempt, last), signal);
        if (!(await sweepMayCall())) return STOPPED;
        await acquire(signal);
        holding = true;
      }
    }
    return last ?? {};
  } finally {
    if (holding) release();
  }
}

/** One signed affiliate-API call; null when the app key is not configured. */
export function callAffiliateApi(method: string, params: Record<string, string>): Promise<any> {
  if (!ALIE_KEY || !ALIE_SECRET) return Promise.resolve(null);
  return callApi({ app_key: ALIE_KEY, format: 'json', v: '2.0', sign_method: 'md5', method, ...params });
}

/**
 * The link a product is stored and rendered with.
 *
 * Only an `s.click.aliexpress.com` promotion link, issued by the API for our
 * tracking id, is attributed to us. Writing `aff_fcid` onto a bare item URL by
 * hand credits nobody, so this no longer pretends to: a product without a
 * promotion link keeps its plain item URL. Neither leaves this file: publish()
 * keeps the link on our side and hands out `/api/go?id=`.
 */
export function ensureAffiliateTracking(url: string, productId?: string | number): string {
  const id = String(productId ?? '').trim();
  if (isPromotionLink(url)) return url;
  if (!url) return /^\d+$/.test(id) ? `https://www.aliexpress.com/item/${id}.html` : url;
  let host = '';
  try {
    host = new URL(url, 'https://www.aliexpress.com').hostname;
  } catch {
    return url;
  }
  if (!/(^|\.)aliexpress\.com$/i.test(host)) return url;
  // Drop a hand-written aff_* parameter: it looks tracked and is not.
  return /^\d+$/.test(id) ? `https://www.aliexpress.com/item/${id}.html` : url.replace(/([?&])aff_[a-z]+=[^&]*&?/gi, '$1').replace(/[?&]$/, '');
}

export function productVideoUrl(raw: unknown): string | undefined {
  const s = String(raw || '');
  return /^https:\/\/[a-z0-9.-]+\.aliexpress-media\.com\/\S+$/i.test(s) ? s : undefined;
}

/** True only for a link AliExpress will credit to our tracking id. */
export function isPromotionLink(url: string | undefined | null): boolean {
  return /^https:\/\/s\.click\.aliexpress\.com\//i.test(url || '');
}

/** AliExpress item id from an item URL, or '' when there is none. */
export function itemIdFromUrl(url: string): string {
  return url.match(/\/item\/(\d+)\.html/)?.[1] || '';
}

/**
 * Item id -> promotion link, from an `aliexpress.affiliate.link.generate`
 * response. Keyed by item id rather than by the echoed source URL, because the
 * API may normalise the URL it echoes back.
 */
export function parsePromotionLinks(data: any): Map<string, string> {
  const out = new Map<string, string>();
  const raw = data?.aliexpress_affiliate_link_generate_response?.resp_result?.result?.promotion_links?.promotion_link;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  for (const entry of list) {
    const link = String(entry?.promotion_link || '');
    const id = itemIdFromUrl(String(entry?.source_value || ''));
    if (id && isPromotionLink(link)) out.set(id, link);
  }
  return out;
}

/** link.generate takes a comma-separated list; 50 per call is the documented cap. */
const LINK_BATCH = 50;

/**
 * Promotion links for item ids, one signed call per 50. Fails open to an
 * empty map, so a failure leaves the fallback link in place rather than
 * breaking the page.
 */
export async function generatePromotionLinks(ids: string[]): Promise<Map<string, string>> {
  const asked = [...new Set(ids.filter((id) => /^\d+$/.test(id)))];
  if (asked.length === 0) return new Map();
  const out = await rememberedLinks(asked);
  const unique = asked.filter((id) => !out.has(id));
  if (unique.length === 0) return out;
  if (!canIssuePromotionLinks()) {
    console.error('promotion links not issued: ALIEXPRESS_APP_KEY, ALIEXPRESS_APP_SECRET or ALIEXPRESS_TRACKING_ID is missing');
    return out;
  }
  for (let i = 0; i < unique.length; i += LINK_BATCH) {
    const batch = unique.slice(i, i + LINK_BATCH);
    try {
      const data = await callApi({
        app_key: ALIE_KEY,
        format: 'json',
        v: '2.0',
        sign_method: 'md5',
        method: 'aliexpress.affiliate.link.generate',
        tracking_id: TRACKING_ID,
        promotion_link_type: '0',
        source_values: batch.map((id) => `https://www.aliexpress.com/item/${id}.html`).join(','),
      });
      const issued = parsePromotionLinks(data);
      rememberLinks(issued);
      for (const [id, link] of issued) out.set(id, link);
    } catch { /* keep the fallback links */ }
  }
  return out;
}

/**
 * Give every product an exit link that earns. The search API usually returns
 * `promotion_link` already; when it does not (PDPs fetched by id are where
 * this was seen), the item gets one from link.generate instead of leaving the
 * visit untracked.
 */
export async function withPromotionLinks<T extends { id: string; affiliateLink: string }>(products: T[]): Promise<T[]> {
  const missing = products.filter((p) => !isPromotionLink(p.affiliateLink)).map((p) => p.id);
  if (missing.length === 0) return products;
  const links = await generatePromotionLinks(missing);
  if (links.size === 0) return products;
  return products.map((p) => {
    const link = isPromotionLink(p.affiliateLink) ? null : links.get(p.id);
    return link ? { ...p, affiliateLink: link } : p;
  });
}

export type { PromoCode };

/**
 * The seller code the affiliate API attaches to a few listings (1 of 47 on a
 * 2026-11-29 search), until it ends. It does not say where the code works, so
 * every surface shows it with promoCaveat.
 */
export function parsePromoCode(info: any, now = new Date()): PromoCode | null {
  const code = String(info?.promo_code || '').trim();
  const endsAt = String(info?.code_availabletime_end || '').trim();
  if (!code || !endsAt) return null;
  if (!isLivePromo(endsAt, now)) return null;
  if (info.code_quantity != null && Number(info.code_quantity) <= 0) return null;
  const min = parseFloat(info.code_mini_spend);
  return { code, value: String(info.code_value || '').trim(), minSpend: Number.isFinite(min) ? min : null, endsAt };
}

export interface SearchProduct {
  id: string;
  sku: string;
  title: string;
  /** Full API title, kept when `title` carries a generated Hebrew override. */
  originalTitle?: string;
  price: number;
  originalPrice: number | null;
  currency: string;
  imageUrl: string;
  images: string[];
  /** Our own redirect (`/api/go?id=`); the tracked link stays on the server (lib/buy-links.ts). */
  affiliateLink: string;
  rating: number;           // 0-100 (evaluate_rate %)
  /**
   * Always 0. It used to be read from `last_5_days_trade_count`, a field the
   * affiliate API does not return — verified 2026-08-15 against a live
   * response, whose key list has no such entry. So every product on the site
   * claimed 0 reviews, and anything scoring on it was scoring on a constant.
   *
   * Kept on the type because the compare table and wishlist entries still carry
   * the shape. Real counts come from lib/reviews.ts, which reads AliExpress'
   * own review endpoint, and are surfaced per page rather than smuggled in
   * here.
   */
  reviewCount: number;
  volume: number;            // lastest_volume (total sold)
  category: string;
  categoryPath: string;      // first > second level
  shopName: string;
  shopId: string;
  discount: string;
  freeShipping: boolean;
  /** Seller's product video (mp4), when the listing has one. */
  videoUrl?: string;
  promoCode?: PromoCode | null;
  /** When the price was read; set only on a product served from our own storage. */
  pricedAt?: string;
}

/** `language` overrides the region's title language; prices and shipping stay the region's. */
export async function searchAliExpress(keywords: string, region: string, pageSize = 10, language?: string, opts: { throwOnFailure?: boolean; page?: number } = {}): Promise<SearchProduct[]> {
  const cfg = { ...(REGION_MAP[region] || REGION_MAP.eu), ...(language ? { language } : {}) };
  const data = await callApi({
    app_key: ALIE_KEY,
    format: 'json',
    v: '2.0',
    sign_method: 'md5',
    method: 'aliexpress.affiliate.product.query',
    tracking_id: TRACKING_ID,
    keywords,
    target_language: cfg.language,
    target_currency: cfg.currency,
    ship_to_country: cfg.shipToCountry,
    page_size: String(pageSize),
    ...(opts.page ? { page_no: String(opts.page) } : {}),
    sort: 'LAST_VOLUME_DESC',
  });
  const answer = data?.aliexpress_affiliate_product_query_response?.resp_result;
  // 405 is how the API says "no products"; anything else without products is a failed call.
  if (opts.throwOnFailure && ![200, 405].includes(Number(answer?.resp_code))) throw new Error('product search failed');
  return mapApiProducts(answer?.result?.products?.product || [], region, cfg);
}

/**
 * AliExpress's own list of products selling well for affiliates in a country,
 * across every category, or within `categoryIds` (comma-separated). Finds rising
 * products our keyword sweeps never search for.
 */
export async function hotProducts(region: string, pageNo = 1, pageSize = 50, categoryIds?: string): Promise<SearchProduct[]> {
  const cfg = REGION_MAP[region] || REGION_MAP.eu;
  const data = await callAffiliateApi('aliexpress.affiliate.hotproduct.query', {
    tracking_id: TRACKING_ID,
    ...(categoryIds ? { category_ids: categoryIds } : {}),
    target_language: cfg.language,
    target_currency: cfg.currency,
    ship_to_country: cfg.shipToCountry,
    page_no: String(pageNo),
    page_size: String(pageSize),
    sort: 'LAST_VOLUME_DESC',
  });
  const result = data?.aliexpress_affiliate_hotproduct_query_response?.resp_result?.result;
  return mapApiProducts(result?.products?.product || [], region, cfg);
}

/** Keeps each tracked link for /api/go and returns the products as anyone outside may see them. */
function publish<T extends SearchProduct>(products: T[], region: string): T[] {
  rememberLinks(products.filter((p) => isPromotionLink(p.affiliateLink)).map((p) => [p.id, p.affiliateLink]));
  return products.map((p) => toPublicProduct(p, region));
}

async function mapApiProducts(products: any[], region: string, cfg: { language: string; currency: string; shipToCountry: string }): Promise<SearchProduct[]> {
  const mapped = products.map((p: any) => {
    const rawTitle: string = p.product_title || 'Product';
    return {
    id: String(p.product_id),
    sku: p.sku_id || '',
    title: cfg.language === 'HE' ? sanitizeHebrewTitle(rawTitle) : cleanTitle(rawTitle),
    price: parseFloat(p.target_sale_price || '0'),
    originalPrice: p.target_original_price ? parseFloat(p.target_original_price) : null,
    currency: p.target_sale_price_currency || cfg.currency,
    imageUrl: p.product_main_image_url || '',
    images: p.product_small_image_urls?.string || [],
    affiliateLink: ensureAffiliateTracking(p.promotion_link || p.product_detail_url || '', p.product_id),
    rating: parseFloat(String(p.evaluate_rate || '0').replace('%', '')),
    reviewCount: 0, // see the field docs on SearchProduct
    volume: parseInt(p.lastest_volume || '0'),
    category: p.first_level_category_name || '',
    categoryPath: (p.first_level_category_name || '') + ' > ' + (p.second_level_category_name || ''),
    shopName: p.shop_name || '',
    shopId: String(p.shop_id || ''),
    discount: p.discount && !p.discount.startsWith('0') ? p.discount : '',
    freeShipping: false,
    ...(productVideoUrl(p.product_video_url) ? { videoUrl: productVideoUrl(p.product_video_url) } : {}),
    promoCode: parsePromoCode(p.promo_code_info),
    };
  });
  const tracked = publish(await withPromotionLinks(mapped as SearchProduct[]), region);
  return cfg.language === 'HE' ? applyHebrewOverrides(tracked) : tracked;
}

export async function searchCollection(region: string, keywords: string[], limit = 4, maxPrice: number | null = null): Promise<SearchProduct[]> {
  return withProductPageOffers(await rankedCollectionCandidates(region, keywords, limit, maxPrice), region);
}

/** searchCollection without the per-card price check, for callers that re-rank and check only what they show. */
export async function rankedCollectionCandidates(region: string, keywords: string[], limit = 4, maxPrice: number | null = null): Promise<SearchProduct[]> {
  const all: SearchProduct[] = [];
  const seen = new Set<string>();
  const batches = await Promise.all(
    keywords.slice(0, 3).map((kw) =>
      searchAliExpress(kw, region, Math.ceil(limit * 1.5)).catch(() => [] as SearchProduct[])
    )
  );
  for (const products of batches) {
    for (const p of products) {
      if (!seen.has(p.id) && !seen.has(p.sku)) {
        seen.add(p.id);
        if (p.sku) seen.add(p.sku);
        all.push(p);
      }
    }
  }
  // Drop the products we would not stand behind before ranking what is left.
  // Measured over 395 live products, the floor removes ~13% and still leaves
  // every keyword with results (lib/quality.ts). This is the one place every
  // collection, mood and trending surface funnels through, so gating here
  // covers all of them; PDPs fetch by id and are deliberately not affected, so
  // an already-indexed product page never starts 404ing because of this.
  //
  // Fails open: if the floor would empty a non-empty result, the unfiltered
  // list is ranked instead. An empty section is worse than a mediocre product.
  //
  // Ranking used to be volume * 10 + rating * 3, which let order count decide
  // everything: a 91%-rated item with 9k orders beat a 98% one with 5k. Now
  // products that clear the featured bar (94%+, 1,000+ orders) come first,
  // ordered by rating with orders as the tiebreak (lib/quality.ts), and the
  // rest of the floor only tops the list up.
  //
  // Every card links to /product/<id>, which resolves by id. Search returns
  // some items the by-id lookup never does, and those cards were dead 404 links.
  return rankForFeature(maxPrice == null ? all : all.filter((p) => p.price > 0 && p.price <= maxPrice)).slice(0, limit);
}

// Search quotes a different price than the by-id call each product page makes,
// so every card that links to /product/<id> takes its price from that call.
/**
 * Products for each mood board slot. Searches in English so `slotMatches`
 * reads one language whatever the region, keeps only listings the slot's rule
 * allows, shows a product in one slot at most, then takes each card's price
 * and, outside English regions, its localized title from the by-id lookup the
 * product page itself uses. A slot with its own `fits` is judged by that instead.
 */
export async function searchMoodSlots(region: string, slots: (SlotRule & { keywords: string[]; fits?: (p: SearchProduct) => boolean })[], limit = 4): Promise<SearchProduct[][]> {
  const candidates = await Promise.all(
    slots.map(async (slot) => {
      const batches = await Promise.all(
        slot.keywords.slice(0, 3).map((kw) => searchAliExpress(kw, region, 20, 'EN').catch(() => [] as SearchProduct[]))
      );
      const seen = new Set<string>();
      const all = batches.flat().filter((p) => {
        if (seen.has(p.id) || !(slot.fits ? slot.fits(p) : slotMatches(p.title, slot))) return false;
        seen.add(p.id);
        return true;
      });
      return rankForFeature(keepFitting(all, slot.cats));
    })
  );
  const picked = pickDistinct(dropPriceOutliers(candidates), limit);
  const english = (REGION_MAP[region] || REGION_MAP.eu).language === 'EN';
  return Promise.all(
    picked.map(async (list) => {
      if (!list.length) return list;
      const local = new Map<string, SearchProduct>();
      const kept = await keepLinkable(list, async (ids) => {
        const found = await getProductsByIds(ids, region, { throwOnFailure: true, asOnPage: true });
        for (const f of found) local.set(f.id, f);
        return found;
      });
      if (english) return kept;
      return kept.map((p) => {
        const f = local.get(p.id);
        return f ? { ...p, title: f.title, originalTitle: f.originalTitle } : p;
      });
    })
  );
}

export function withProductPageOffers<T extends SearchProduct>(products: T[], region: string, capMs?: number): Promise<T[]> {
  const lookup = (ids: string[]) => getProductsByIds(ids, region, { offerOnly: true, throwOnFailure: true, asOnPage: true });
  return capMs ? keepLinkableWithin(products, lookup, capMs) : keepLinkable(products, lookup);
}

/**
 * Clean up common machine-translation artifacts in Hebrew product titles
 * returned by the AliExpress API (broken geresh spacing like "גאדג 'טים",
 * Latin words fused into Hebrew ones, doubled spaces).
 * Applied only when the request language is HE.
 */
function sanitizeHebrewTitle(title: string): string {
  return title
    .replace(/([א-ת])\s*['`]\s*([א-ת])/g, '$1׳$2')
    .replace(/([A-Za-z])(?=[א-ת])/g, '$1 ')
    .replace(/([א-ת])(?=[A-Za-z])/g, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Swap in LLM-written natural Hebrew titles (lib/hebrew-titles.ts) for the
 * API's literal machine translations. One DB round-trip per page; fail-open,
 * so a store outage changes nothing. The full API title survives on
 * `originalTitle` for tooltips and anywhere the long form is still wanted.
 */
async function applyHebrewOverrides(products: SearchProduct[]): Promise<SearchProduct[]> {
  if (!products.length) return products;
  const overrides = await getHebrewTitles(products.map((p) => p.id));
  if (!overrides.size) return products;
  return products.map((p) => {
    const title = overrides.get(p.id);
    return title ? { ...p, originalTitle: p.title, title } : p;
  });
}

function mapRawProduct(p: any, cfg: { language: string; currency: string; shipToCountry: string }): SearchProduct {
  const rawTitle: string = p.product_title || 'Product';
  return {
    id: String(p.product_id),
    sku: p.sku_id || '',
    title: cfg.language === 'HE' ? sanitizeHebrewTitle(rawTitle) : cleanTitle(rawTitle),
    price: parseFloat(p.target_sale_price || p.sale_price || '0'),
    originalPrice: (p.target_original_price || p.original_price)
      ? parseFloat(p.target_original_price || p.original_price)
      : null,
    currency: p.target_sale_price_currency || p.sale_price_currency || cfg.currency,
    imageUrl: p.product_main_image_url || '',
    images: p.product_small_image_urls?.string || [],
    affiliateLink: ensureAffiliateTracking(p.promotion_link || p.product_detail_url || '', p.product_id),
    rating: parseFloat(String(p.evaluate_rate || '0').replace('%', '')),
    reviewCount: 0, // see the field docs on SearchProduct
    volume: parseInt(p.lastest_volume || '0', 10),
    category: p.first_level_category_name || '',
    categoryPath: (p.first_level_category_name || '') + ' > ' + (p.second_level_category_name || ''),
    shopName: p.shop_name || '',
    shopId: String(p.shop_id || ''),
    discount: p.discount && !String(p.discount).startsWith('0') ? String(p.discount) : '',
    freeShipping: false,
    ...(productVideoUrl(p.product_video_url) ? { videoUrl: productVideoUrl(p.product_video_url) } : {}),
    promoCode: parsePromoCode(p.promo_code_info),
  };
}

const KNOWN_MISS = {};

/** AliExpress lists one product under two numbers, one for the US site and one for everywhere else, always this far apart. */
const US_LISTING_OFFSET = 2 ** 51;

/** The number a product is sold under in a region; asked for by its US number, AliExpress finds nothing outside the US. */
export function localListingId(id: string, region: string): string {
  const n = Number(id);
  return region !== 'us' && Number.isSafeInteger(n) && n > US_LISTING_OFFSET + 1e15 ? String(n - US_LISTING_OFFSET) : id;
}

/** The other number the same product is listed under. */
export function otherListingId(id: string): string | null {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1e15) return null;
  return String(n > US_LISTING_OFFSET + 1e15 ? n - US_LISTING_OFFSET : n + US_LISTING_OFFSET);
}

const asAsked = (p: SearchProduct, askedAs: Map<string, string>): SearchProduct => ({ ...p, id: askedAs.get(p.id) ?? p.id });

/** Ids one call takes when it may fall back to product.query, which is only known to answer for this many. */
export const QUERY_IDS_PER_CALL = 4;

/**
 * Fetch products by AliExpress product IDs (for comparison pages).
 * Uses affiliate productdetail.get, falls back to product.query with product_ids.
 * productdetail.get takes the destination as `country`, the search calls as `ship_to_country`. A wrong name is
 * ignored without an error, and the answer is then a price no buyer in that country is shown.
 * `asOnPage` answers from the saved copy a product page is built from, and asks AliExpress only for the rest.
 * A failed lookup throws only when nothing was saved; otherwise the saved ones are the answer.
 * A job never gets a saved answer: it would record an old price as today's.
 */
export async function getProductsByIds(ids: string[], region: string, opts: { atMost?: number; offerOnly?: boolean; recheck?: boolean; throwOnFailure?: boolean; country?: string; signal?: AbortSignal; asOnPage?: boolean } = {}): Promise<SearchProduct[]> {
  const cleanIds = [...new Set(ids.map(id => String(id).trim()).filter(Boolean))].slice(0, opts.atMost ?? QUERY_IDS_PER_CALL);
  if (cleanIds.length === 0) return [];

  if (opts.asOnPage && storedFirst() && !currentSweep()) {
    const saved = await currentCopies(cleanIds, region);
    if (saved.size) {
      const rest = cleanIds.filter((id) => !saved.has(id));
      const live = rest.length ? await getProductsByIds(rest, region, { ...opts, asOnPage: false }).catch(() => []) : [];
      const own = [...saved.values()];
      const titled = region === 'il' && !opts.offerOnly ? await applyHebrewOverrides(own) : own;
      const all = new Map([...titled, ...live].map((p) => [p.id, p]));
      return cleanIds.flatMap((id) => all.get(id) ?? []);
    }
  }

  const regionCfg = REGION_MAP[region] || REGION_MAP.eu;
  const cfg = opts.country ? { ...regionCfg, shipToCountry: opts.country } : regionCfg;
  const askedAs = new Map(cleanIds.map((id) => [localListingId(id, region), id]));
  const productIds = [...askedAs.keys()].join(',');
  const remembersMiss = Boolean(opts.offerOnly) && askedAs.size === 1;
  let askedKey = '';
  let detailEmpty = false;
  let refused = false;
  let queryRefused = false;
  // A price check reads only the offer; links and titles cost an API call and a DB trip.
  const answered = async (list: any[]) => {
    const raw = list.map((p) => mapRawProduct(p, cfg));
    const own = opts.offerOnly ? raw.map((p) => toPublicProduct(p, region)) : publish(await withPromotionLinks(raw), region);
    return own.map((p) => asAsked(p, askedAs));
  };

  // Prefer productdetail.get for accurate multi-product fetch
  try {
    const data = await callApi({
      app_key: ALIE_KEY,
      format: 'json',
      v: '2.0',
      sign_method: 'md5',
      method: 'aliexpress.affiliate.productdetail.get',
      tracking_id: TRACKING_ID,
      product_ids: productIds,
      target_language: cfg.language,
      target_currency: cfg.currency,
      country: cfg.shipToCountry,
    }, cleanIds.length > QUERY_IDS_PER_CALL ? 3 : 2, remembersMiss ? async (key) => {
      askedKey = key;
      const miss = opts.recheck ? null : await readApiCache(missKey(key), 'aliexpress.affiliate.productdetail.get');
      if (miss && !miss.fresh) refreshBehind(missKey(key), () => getProductsByIds(cleanIds, region, { offerOnly: true, recheck: true, country: opts.country }));
      return miss && KNOWN_MISS;
    } : undefined, opts.signal);
    if (data === KNOWN_MISS) return [];
    detailEmpty = answeredWithout(data, productIds);
    refused = isLimitError(data);
    const result = data?.aliexpress_affiliate_productdetail_get_response?.resp_result?.result;
    const products = result?.products?.product || result?.ae_item_list || [];
    const list = Array.isArray(products) ? products : products ? [products] : [];
    if (list.length > 0) {
      const mapped = await answered(list);
      // Preserve requested order
      const ordered = cleanIds
        .map(id => mapped.find((p: SearchProduct) => p.id === id))
        .filter(Boolean) as SearchProduct[];
      return cfg.language === 'HE' && !opts.offerOnly ? applyHebrewOverrides(ordered) : ordered;
    }
  } catch { /* fall through */ }

  // Being refused is no reason to call twice as much: a job does not ask again, a page view asks once.
  if (refused && (currentSweep() || refusedForNow())) {
    if (opts.throwOnFailure) throw new Error('product lookup refused');
    return [];
  }

  // Fallback: product.query with product_ids
  if (cleanIds.length <= QUERY_IDS_PER_CALL) try {
    const data = await callApi({
      app_key: ALIE_KEY,
      format: 'json',
      v: '2.0',
      sign_method: 'md5',
      method: 'aliexpress.affiliate.product.query',
      tracking_id: TRACKING_ID,
      product_ids: productIds,
      target_language: cfg.language,
      target_currency: cfg.currency,
      ship_to_country: cfg.shipToCountry,
      page_size: String(cleanIds.length),
    }, refused ? 1 : 2, undefined, opts.signal);
    queryRefused = isLimitError(data);
    if (askedKey && detailEmpty && answeredWithout(data, productIds)) await writeApiMiss(askedKey);
    const result = data?.aliexpress_affiliate_product_query_response?.resp_result?.result;
    const products = result?.products?.product || [];
    const list = Array.isArray(products) ? products : [];
    if (list.length > 0) {
      const mapped = await answered(list);
      const ordered = cleanIds
        .map(id => mapped.find((p: SearchProduct) => p.id === id))
        .filter(Boolean) as SearchProduct[];
      return cfg.language === 'HE' && !opts.offerOnly ? applyHebrewOverrides(ordered) : ordered;
    }
  } catch { /* ignore */ }

  // A refused second lookup is no answer: a job would mark the product as asked about, a page would drop its card.
  if ((!detailEmpty || queryRefused) && opts.throwOnFailure) throw new Error('product lookup failed');
  return [];
}

const OFFER_CHECK_MS = 3000;
const checking = new Map<string, Promise<SearchProduct[]>>();

/** What products cost in a region, for a visitor already on the page: given up after three seconds, and asked once for everyone who asks meanwhile. Throws when AliExpress gave no answer. */
export function checkOffers(ids: string[], region: string, country?: string): Promise<SearchProduct[]> {
  const key = [region, country, ...ids].join(' ');
  let check = checking.get(key);
  if (!check) {
    check = getProductsByIds(ids, region, { country, offerOnly: true, throwOnFailure: true, signal: AbortSignal.timeout(OFFER_CHECK_MS) })
      .finally(() => checking.delete(key));
    checking.set(key, check);
  }
  return check;
}

export { OFFERS_PER_CALL };

/**
 * Current offers for the price refresh: no promotion links asked for (one in the answer is kept), no stored answers read or written.
 * Null when AliExpress did not answer, so a refused call is never taken for ended listings.
 */
export async function getOffers(ids: string[], region: string): Promise<SearchProduct[] | null> {
  if (!ALIE_KEY || !ALIE_SECRET || !ids.length) return null;
  const cfg = REGION_MAP[region] || REGION_MAP.eu;
  const askedAs = new Map(ids.map((id) => [localListingId(id, region), id]));
  const data = await callApiLive({
    app_key: ALIE_KEY,
    format: 'json',
    v: '2.0',
    sign_method: 'md5',
    method: 'aliexpress.affiliate.productdetail.get',
    ...(TRACKING_ID ? { tracking_id: TRACKING_ID } : {}),
    product_ids: [...askedAs.keys()].join(','),
    target_language: cfg.language,
    target_currency: cfg.currency,
    country: cfg.shipToCountry,
  }, 2);
  const answer = data?.aliexpress_affiliate_productdetail_get_response?.resp_result;
  if (![200, 405].includes(Number(answer?.resp_code))) return null;
  const list = [answer.result?.products?.product ?? []].flat();
  return publish(list.map((p: any) => mapRawProduct(p, cfg)), region).map((p) => asAsked(p, askedAs)).filter((p: SearchProduct) => ids.includes(p.id));
}

export interface PromoProduct extends SearchProduct {
  /** [first_level_category_id, second_level_category_id], language independent. */
  categoryIds: string[];
}

export function mapPromoProduct(p: any, region: string): PromoProduct {
  const cfg = REGION_MAP[region] || REGION_MAP.eu;
  return {
    ...mapRawProduct(p, cfg),
    categoryIds: [String(p.first_level_category_id || ''), String(p.second_level_category_id || '')],
  };
}

/** Names of the promo pools AliExpress currently runs for affiliates. */
export async function getFeaturedPromos(): Promise<string[]> {
  const data = await callApi({
    app_key: ALIE_KEY,
    format: 'json',
    v: '2.0',
    sign_method: 'md5',
    method: 'aliexpress.affiliate.featuredpromo.get',
  });
  const raw = data?.aliexpress_affiliate_featuredpromo_get_response?.resp_result?.result?.promos?.promo;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list.map((p: any) => String(p?.promo_name || '')).filter(Boolean);
}

/**
 * One page of a promo pool for the region. Only products with a promotion
 * link come back: a sale page link that is not credited to us is not shown.
 */
export async function getPromoProducts(promotionName: string, region: string, pageSize = 50, pageNo = 1): Promise<PromoProduct[]> {
  const cfg = REGION_MAP[region] || REGION_MAP.eu;
  const data = await callApi({
    app_key: ALIE_KEY,
    format: 'json',
    v: '2.0',
    sign_method: 'md5',
    method: 'aliexpress.affiliate.featuredpromo.products.get',
    tracking_id: TRACKING_ID,
    promotion_name: promotionName,
    target_currency: cfg.currency,
    target_language: cfg.language,
    country: cfg.shipToCountry,
    page_size: String(pageSize),
    page_no: String(pageNo),
  });
  const raw = data?.aliexpress_affiliate_featuredpromo_products_get_response?.resp_result?.result?.products?.product;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const linked = (await withPromotionLinks(list.map((p: any) => mapPromoProduct(p, region))))
    .filter((p) => isPromotionLink(p.affiliateLink));
  const tracked = publish(linked, region);
  return cfg.language === 'HE' ? (applyHebrewOverrides(tracked) as Promise<PromoProduct[]>) : tracked;
}

export { REGION_MAP };