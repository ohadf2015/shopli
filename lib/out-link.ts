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
export function outHref(link: string, productId?: string): string {
  const url = aliexpressUrl(link);
  if (!url) return link;
  if (!isTrackedExit(link)) {
    const id = ITEM_ID_RE.exec(url.pathname)?.[1];
    if (id) return `${GO_PATH}?id=${id}`;
  }
  // A tracked link names no product, so the product rides along: a click on a copy
  // of this link made outside our pages is then still tied to the product.
  const pid = goProductId(productId);
  return `${GO_PATH}?u=${encodeURIComponent(link)}${pid ? `&pid=${pid}` : ''}`;
}

/** A deal card's direct buy exit: our redirect, which issues a promotion link at click time. */
export const railBuyHref = (productId: string, region: string) =>
  `${GO_PATH}?id=${encodeURIComponent(productId)}&region=${encodeURIComponent(region)}`;

/**
 * Buy exit for another store's offer (lib/stores.ts). /api/go looks the
 * tracked link up from the store's own feed, so no outside URL rides in the link.
 */
export const storeBuyHref = (store: string, offerId: string, region: string) =>
  `${GO_PATH}?store=${encodeURIComponent(store)}&oid=${encodeURIComponent(offerId)}&region=${encodeURIComponent(region)}`;

/** An offer id from a store feed as /api/go accepts it, or null. */
export function goOfferId(v: string | string[] | null | undefined): string | null {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.length <= 200 && /^[\w.:\-/]+$/.test(s) ? s : null;
}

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
 * Assistants that fetch or browse for one person at a time, by the user agent
 * each publishes for those requests (not their crawlers). ChatGPT-User's agent
 * string links openai.com/bot, so the crawler check alone would refuse it.
 */
const ASSISTANT_UAS: Array<[RegExp, string]> = [
  [/ChatGPT-User\//i, 'chatgpt'],
  [/Claude-User\//i, 'claude'],
  [/Perplexity-User\//i, 'perplexity'],
  [/MistralAI-User\//i, 'mistral'],
];

/** Hosts of agents that sign their requests (Web Bot Auth `Signature-Agent`). */
const SIGNATURE_AGENTS: Array<[RegExp, string]> = [
  [/(^|\.)chatgpt\.com$/i, 'chatgpt'],
  [/(^|\.)openai\.com$/i, 'chatgpt'],
  [/(^|\.)anthropic\.com$/i, 'claude'],
  [/(^|\.)claude\.ai$/i, 'claude'],
  [/(^|\.)perplexity\.ai$/i, 'perplexity'],
];

/**
 * The assistant a request comes from when it acts for a person (following a buy
 * link it was given, or a browser it drives), else null. Such a visit is a
 * shopper, so the buy redirect lets it through and records which assistant.
 */
export function assistantAgent(ua: string | undefined, signatureAgent?: string | string[]): string | null {
  for (const [re, name] of ASSISTANT_UAS) if (ua && re.test(ua)) return name;
  const sig = String(Array.isArray(signatureAgent) ? signatureAgent[0] : signatureAgent ?? '').replace(/^"|"$/g, '').trim();
  if (!sig) return null;
  let host = '';
  try {
    host = new URL(/^https?:\/\//i.test(sig) ? sig : `https://${sig}`).hostname;
  } catch {
    return null;
  }
  for (const [re, name] of SIGNATURE_AGENTS) if (re.test(host)) return name;
  return null;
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
