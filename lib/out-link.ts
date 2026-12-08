const AE_HOST_RE = /(^|\.)aliexpress\.com$/;

export const GO_PATH = '/api/go';

function aliexpressUrl(raw: string | null | undefined): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && AE_HOST_RE.test(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

const PROMOTION_RE = /^https:\/\/s\.click\.aliexpress\.com\//i;
const ITEM_ID_RE = /\/item\/(\d{10,20})\.html/;

/** True only for a link AliExpress credits to our tracking id (an s.click promotion link). */
export function isTrackedExit(link: string | null | undefined): boolean {
  return PROMOTION_RE.test(link || '');
}

/**
 * Outbound AliExpress links go through our redirect so crawlers never reach the
 * tracked link. A plain item URL (no promotion link was issued for it when the
 * page rendered) goes out as `?id=`, so /api/go asks for a promotion link at
 * click time instead of sending the shopper to an untracked page.
 */
export function outHref(link: string): string {
  const url = aliexpressUrl(link);
  if (!url) return link;
  if (!isTrackedExit(link)) {
    const id = ITEM_ID_RE.exec(url.pathname)?.[1];
    if (id) return `${GO_PATH}?id=${id}`;
  }
  return `${GO_PATH}?u=${encodeURIComponent(link)}`;
}

/** A deal card's direct buy exit: our redirect, which issues a promotion link at click time. */
export const railBuyHref = (productId: string, region: string) =>
  `${GO_PATH}?id=${encodeURIComponent(productId)}&region=${encodeURIComponent(region)}`;

/** Item id of an AliExpress item URL, or null. */
export function aliexpressItemId(link: string | null | undefined): string | null {
  const url = aliexpressUrl(link);
  return url ? ITEM_ID_RE.exec(url.pathname)?.[1] || null : null;
}

/** The AliExpress URL a /api/go link points at, or null for anything else (no open redirect). */
export function goTarget(u: string | string[] | null | undefined): string | null {
  const url = aliexpressUrl(Array.isArray(u) ? u[0] : u);
  return url ? url.toString() : null;
}

/** The AliExpress product id a /api/go?id= link asks for, or null. */
export function goProductId(id: string | string[] | null | undefined): string | null {
  const v = Array.isArray(id) ? id[0] : id;
  return v && /^\d{10,20}$/.test(v) ? v : null;
}

const BOT_UA_RE =
  /bot|crawl|spider|slurp|headless|preview|scrap|fetch|monitor|lighthouse|pagespeed|facebookexternalhit|meta-external|python|curl|wget|httpclient|okhttp|axios|go-http|java\/|libwww|node|scrapy|phantom|puppeteer|playwright|selenium|bytespider|petalbot|ahrefs|semrush|mj12|dotbot|yandex|baidu|sogou|360spider|applebot/i;

export function isBotUserAgent(ua: string | undefined): boolean {
  return !ua || BOT_UA_RE.test(ua);
}

/**
 * Path of the redirect that sends a shopper to one product through Shopli's
 * affiliate link. /api/go asks AliExpress for a promotion link at click time,
 * so this works for any product id, including ones whose tracked link was never
 * issued (price-drop picks, markdown listings, structured data). `src` names the
 * surface for click attribution (2-20 lowercase letters). Null for a bad id.
 */
export function goByIdPath(productId: string | number | null | undefined, src: string, region?: string): string | null {
  const id = goProductId(String(productId ?? ''));
  if (!id) return null;
  const params = [`id=${id}`, `src=${src}`, `pid=${id}`];
  if (region && /^[a-z]{2}$/.test(region)) params.push(`region=${region}`);
  return `${GO_PATH}?${params.join('&')}`;
}
