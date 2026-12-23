import { promoCaveat } from './promo-code';
import { SITE_URL } from './seo';
import { aliexpressIdFromInput } from './ae-link';
import { GO_PATH, goByIdPath } from './out-link';
import { getRegion, isValidRegion } from './regions';
import { computeVerdict, verdictLabel, verdictReason, type PricePoint, type Verdict } from './verdict';
import type { SearchProduct } from './aliexpress';

const AE_HOST_RE = /(^|\.)aliexpress\.(com|us|ru)$/i;
const ID_RE = /^\d{10,20}$/;

/** Marks visits that came from an agent reading our API or MCP, so they can be told apart from web arrivals. */
export const AGENT_UTM = 'utm_source=shopli-agent&utm_medium=api';

export type ProductRef = { id: string } | { shortUrl: string };

function aliexpressUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && AE_HOST_RE.test(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

/**
 * What a person or agent pasted: a bare item id, an item URL, or an app share
 * link (a.aliexpress.com/_x, s.click.aliexpress.com/e/_x) that only a redirect
 * reveals. Anything that is not AliExpress is refused.
 */
export function parseProductRef(input: unknown): ProductRef | null {
  const raw = String(input ?? '').trim();
  if (!raw || raw.length > 2048) return null;
  const found = raw.match(/https?:\/\/\S+/)?.[0] ?? raw.match(/(?:^|[^\w.-])([\w.-]*aliexpress\.[a-z]+\/\S+)/i)?.[1] ?? raw;
  const url = aliexpressUrl(/^https?:\/\//i.test(found) ? found : `https://${found}`);
  if (!url) return ID_RE.test(raw) ? { id: raw } : null;
  const id = aliexpressIdFromInput(url.toString());
  return id ? { id } : { shortUrl: url.toString() };
}

/** Follows a share link hop by hop, only ever to AliExpress hosts, until an item id shows up. */
export async function resolveShortLink(
  shortUrl: string,
  fetchImpl: typeof fetch = fetch,
  { hops = 5, timeoutMs = 4000 } = {}
): Promise<string | null> {
  let current = aliexpressUrl(shortUrl);
  const deadline = Date.now() + timeoutMs;
  for (let i = 0; current && i < hops; i++) {
    const id = aliexpressIdFromInput(current.toString());
    // Promotion links land on an internal 3256… id first, which redirects on to the real item id.
    if (id && !id.startsWith('3256')) return id;
    const left = deadline - Date.now();
    if (left <= 0) return null;
    let res: Response;
    try {
      res = await fetchImpl(current.toString(), { redirect: 'manual', signal: AbortSignal.timeout(left) });
    } catch {
      return null;
    }
    const location = res.headers.get('location');
    if (!location) return null;
    current = aliexpressUrl(new URL(location, current).toString());
  }
  return current ? aliexpressIdFromInput(current.toString()) : null;
}

export function productPageUrl(region: string, id: string, tagged = true): string {
  return `${SITE_URL}/${region}/product/${id}${tagged ? `?${AGENT_UTM}` : ''}`;
}

/** The buy link agents get: our redirect, never the tracked AliExpress link itself. */
export function agentBuyUrl(affiliateLink: string, productId: string, region: string): string | null {
  return aliexpressUrl(affiliateLink)
    ? `${SITE_URL}${GO_PATH}?u=${encodeURIComponent(affiliateLink)}&src=agent&pid=${productId}&region=${region}`
    : null;
}

/**
 * A buy link for a product whose tracked link is not at hand (price-drop picks,
 * markdown listings). /api/go asks AliExpress for the promotion link when the
 * link is opened, so it is still the affiliate path.
 */
export function agentBuyUrlById(productId: string, region: string, src = 'agent'): string | null {
  const path = goByIdPath(productId, src, region);
  return path ? `${SITE_URL}${path}` : null;
}

/**
 * The buy link for any agent-facing product. The short by-id redirect comes
 * first: it is about 90 characters, where a tracked promotion link carried in
 * the query runs past a thousand, and an assistant that copies a link that long
 * into a message or a browser can cut or change it. /api/go issues the
 * promotion link when the link is opened. The carried tracked link is the
 * fallback for an id the redirect does not take. Never a raw AliExpress URL.
 */
export function agentBuyLink(affiliateLink: string | undefined, productId: string, region: string): string | null {
  return agentBuyUrlById(productId, region) ?? (affiliateLink ? agentBuyUrl(affiliateLink, productId, region) : null);
}

/** What an agent gets for one price-drop pick: the numbers, the Shopli page, and the affiliate buy link. */
export function agentPick(
  p: { productId: string; title: string; price: number; currency: string; priceMedian: number | null; dropPct: number; recentPerDay: number; rating: number; asOf: string; imageUrl?: string },
  region: string
) {
  return {
    id: p.productId,
    title: p.title,
    price: p.price,
    currency: p.currency,
    usualPrice: p.priceMedian,
    pctUnderUsual: p.dropPct,
    ordersPerDay: p.recentPerDay,
    rating: p.rating || null,
    asOf: p.asOf,
    imageUrl: p.imageUrl && p.imageUrl.startsWith('https://') ? p.imageUrl : null,
    url: productPageUrl(region, p.productId),
    buyUrl: agentBuyUrlById(p.productId, region),
  };
}

export interface AgentVerdict {
  kind: Verdict['kind'];
  label: string;
  reason: string;
  usualPrice: number | null;
  lowestSeen: number | null;
  highestSeen: number | null;
  vsUsualPct: number | null;
  isLowestSeen: boolean;
  ordersPerDay: number | null;
  daysTracked: number;
  readings: number;
}

export function agentVerdict(v: Verdict, currency: string): AgentVerdict {
  const fmt = (n: number) => `${n.toFixed(2)} ${currency}`;
  return {
    kind: v.kind,
    label: verdictLabel(v.kind, 'en'),
    reason: verdictReason(v, 'en', fmt),
    usualPrice: v.median,
    lowestSeen: v.low,
    highestSeen: v.high,
    vsUsualPct: v.vsMedianPct,
    isLowestSeen: v.isLowest,
    ordersPerDay: v.perDay,
    daysTracked: v.spanDays,
    readings: v.readings,
  };
}

export interface AgentProduct {
  id: string;
  title: string;
  price: number;
  currency: string;
  /** ISO country the price is for; AliExpress charges other countries differently. */
  priceCountry: string;
  sellerListPrice: number | null;
  rating: number | null;
  totalOrders: number;
  shop: string;
  category: string;
  imageUrl: string;
  url: string;
  buyUrl: string | null;
  /** A seller code checkout accepted in this region. */
  promoCode?: { code: string; terms: string; endsOn: string; note: string };
  verdict?: AgentVerdict;
}

export function agentProduct(p: SearchProduct, region: string, verdict?: Verdict): AgentProduct {
  return {
    id: p.id,
    title: p.title,
    price: p.price,
    currency: p.currency,
    priceCountry: getRegion(region).defaultShipTo,
    sellerListPrice: p.originalPrice && p.originalPrice > p.price ? p.originalPrice : null,
    rating: p.rating > 0 ? p.rating : null,
    totalOrders: p.volume,
    shop: p.shopName,
    category: p.categoryPath || p.category || '',
    imageUrl: p.imageUrl,
    url: productPageUrl(region, p.id),
    buyUrl: agentBuyLink(p.affiliateLink, p.id, region),
    ...(p.promoCode ? { promoCode: { code: p.promoCode.code, terms: p.promoCode.value, endsOn: p.promoCode.endsAt.slice(0, 10), note: promoCaveat('en') } } : {}),
    ...(verdict ? { verdict: agentVerdict(verdict, p.currency) } : {}),
  };
}

export function agentRegion(input: unknown): string {
  const r = String(input ?? '').toLowerCase();
  return isValidRegion(r) ? r : 'us';
}

export interface PriceCheckDeps {
  getProduct: (id: string, region: string) => Promise<SearchProduct | null>;
  /** Null when the record could not be read, which is not the same as having none. */
  getHistory: (id: string, region: string) => Promise<PricePoint[] | null>;
  /** The number the daily record is kept under, known once getHistory has answered. */
  recordId?: () => string | null;
  /** Starts (or continues) the daily record for a product someone asked about; false when it was not added. */
  watch?: (id: string, region: string, product: SearchProduct) => Promise<boolean | void>;
  fetchImpl?: typeof fetch;
}

export type PriceCheckResult =
  | { ok: true; product: AgentProduct; history: PricePoint[]; historyUnavailable?: true; recording?: boolean }
  | { ok: false; error: 'bad_input' | 'unresolved_link' | 'not_found'; message: string };

export async function priceCheck(input: unknown, region: string, deps: PriceCheckDeps): Promise<PriceCheckResult> {
  const ref = parseProductRef(input);
  if (!ref) return { ok: false, error: 'bad_input', message: 'Send an AliExpress product link or item id.' };
  const id = 'id' in ref ? ref.id : await resolveShortLink(ref.shortUrl, deps.fetchImpl);
  if (!id) return { ok: false, error: 'unresolved_link', message: 'That link did not lead to an AliExpress product. Open it, then copy the address of the product page.' };
  const [found, read] = await Promise.all([deps.getProduct(id, region), deps.getHistory(id, region)]);
  const recordId = deps.recordId?.() ?? id;
  const product = found && recordId !== id ? { ...found, id: recordId } : found;
  const history = read ?? [];
  if (!product || !(product.price > 0)) {
    return { ok: false, error: 'not_found', message: 'AliExpress did not return this product for this region. It may have ended or not ship here.' };
  }
  const recording = deps.watch ? await deps.watch(recordId, region, product).catch(() => false) : undefined;
  const verdict = computeVerdict({ priceNow: product.price, rating: product.rating, history });
  return {
    ok: true,
    product: agentProduct(product, region, verdict),
    history,
    ...(read ? {} : { historyUnavailable: true as const }),
    ...(typeof recording === 'boolean' ? { recording } : {}),
  };
}
