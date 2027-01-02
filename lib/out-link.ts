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
 * tracked link. A known product goes out as `?id=`, and /api/go finds its
 * promotion link at click time, so the tracked link itself is never printed.
 * `?u=` is left for a link saved long ago without its product.
 */
export function outHref(link: string, productId?: string): string {
  const url = aliexpressUrl(link);
  if (!url) return link;
  const id = isTrackedExit(link) ? goProductId(productId) : ITEM_ID_RE.exec(url.pathname)?.[1];
  return id ? `${GO_PATH}?id=${id}` : `${GO_PATH}?u=${encodeURIComponent(link)}`;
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

/** Crawlers give a contact page this way (+https://...). Agents that fetch for one person (Claude-User, Amzn-User) do too, and are left out. */
const CONTACT_LINK_RE = /^(?!.*-(?:User|Agent)\b).*\+\s?https?:\/\//i;

const BOT_UA_RE =
  /bot|crawl|spider|slurp|headless|preview|scrap|fetch|monitor|lighthouse|pagespeed|facebookexternalhit|meta-external|python|curl|wget|httpclient|okhttp|axios|go-http|java\/|libwww|node|scrapy|phantom|puppeteer|playwright|selenium|bytespider|petalbot|ahrefs|semrush|mj12|dotbot|yandex|baidu|sogou|360spider|applebot|^whatsapp|^viber|vkshare|embedly|iframely|mastodon|unfurl|opengraph|googleother|google-inspectiontool|mediapartners-google/i;

/**
 * Names of phones and of browsers people use that contain a word from the rule
 * above. Only the name itself is set aside: the rest of the user agent is still
 * checked, so a crawler on one of these phones is refused.
 */
const PEOPLE_UA_RE = new RegExp(
  [
    // Phones and TVs: Cubot, Logicom (M bot 54, IDbot553), Xtouch XBot, Tecno and Rivo Phantom, Oscal Spider 8, HTC, Botech.
    String.raw`\bcubot(?=[\s_;)])`,
    String.raw`Android [\d.]+; (?:[a-z]{2}-[a-z]{2}; )?(?:(?:[bcmx]|id|vr|power)[ _]?bot(?=[ _]\w|\d)|phantom(?!js|as)|spider(?= \d))`,
    String.raw`Build\/phantom(?!js|as)`,
    String.raw`\bhtc_bot`,
    String.raw`\bbotech\b`,
    // Search apps with a browser inside. Their crawlers go by YandexBot, YandexImages, Baiduspider, Sogou web spider.
    String.raw`\bYandexSearch(?:Browser|WebView)?\/(?=\d)`,
    String.raw`\b(?:com|ru)\.yandex\.(?=[a-z])`,
    String.raw`\bbaidu(?:boxapp|boxpad|browser|input)\/`,
    String.raw`\(Baidu; ?P\d`,
    String.raw`\bSogou(?:MSE|MobileBrowser|Search(?= Android))`,
  ].join('|'),
  'gi'
);

/** True for crawlers, scripts and link previews; a request with no user agent counts as one. */
export function isBotUserAgent(ua: string | undefined): boolean {
  return !ua || CONTACT_LINK_RE.test(ua) || BOT_UA_RE.test(ua.replace(PEOPLE_UA_RE, ' '));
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
