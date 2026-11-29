/**
 * "Find it on AliExpress": turn a product name, or a link to it in another
 * store, into an AliExpress search that does not return replicas of the brand.
 */

/** The Hebrew suggestion chips, so the common searches never wait on a model. */
export const HE_SUGGESTIONS: Record<string, string> = {
  'כוס תרמית עם ידית': '40oz insulated tumbler with handle',
  'מברשת מייבשת': 'hot air styling brush',
  'אוזניות עם סינון רעשים': 'noise cancelling earbuds',
  'מקרן קטן': 'mini projector',
  'שואב אבק ידני אלחוטי': 'cordless handheld vacuum',
  'אקדח עיסוי': 'massage gun',
  'תיק חגורה': 'belt bag',
  'מנורת לילה חכמה': 'smart night light',
};

const STORE_SHORT_HOSTS = /^(a\.co|amzn\.to|amzn\.eu|amzn\.asia|ebay\.us|tgt\.biz|bit\.ly)$/i;
const STORE_HOSTS = /(^|\.)(amazon\.[a-z.]+|a\.co|amzn\.(to|eu|asia)|walmart\.com|target\.com|tgt\.biz|ebay\.[a-z.]+|ebay\.us|etsy\.com|bestbuy\.com|ikea\.com|temu\.com|shein\.com|costco\.com|homedepot\.com|argos\.co\.uk|currys\.co\.uk|zara\.com|hm\.com|sephora\.com|ulta\.com|bit\.ly)$/i;

const UNIT_RE = /^\d+(\.\d+)?(oz|ml|l|w|mah|mm|cm|m|inch|in|gb|tb|hz|v|pcs|pack|qt|lb|kg|g)$/i;
const MODEL_RE = /^(?=.*\d)(?=.*[a-z])[a-z0-9.\-/]+$/i;
const STOP = new Set(['the', 'a', 'an', 'and', 'with', 'for', 'of', 'in', 'by', 'new', 'original', 'genuine', 'official', 'authentic', 'edition', '2024', '2025', '2026']);

function words(s: string): string[] {
  return s
    .replace(/[^\p{L}\p{N}.\s-]+/gu, ' ')
    .split(/[\s-]+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

export function isStoreUrl(input: string): URL | null {
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    return url.protocol === 'https:' && STORE_HOSTS.test(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

/** The product name a store puts in its own URL, or null when the URL carries none. */
export function titleFromStoreUrl(url: URL): string | null {
  const parts = url.pathname.split('/').filter(Boolean).map((p) => decodeURIComponent(p));
  const host = url.hostname.toLowerCase();
  let slug: string | undefined;
  if (/amazon\./.test(host)) {
    const i = parts.findIndex((p) => p === 'dp' || p === 'gp');
    slug = i > 0 ? parts[i - 1] : undefined;
  } else if (/walmart|target|bestbuy|homedepot/.test(host)) {
    slug = parts.find((p) => /[a-z]-[a-z]/i.test(p) && !/^(ip|p|site|A-\d+)$/i.test(p));
  } else if (/ebay\./.test(host)) {
    slug = parts[0] === 'itm' && parts.length > 2 ? parts[1] : undefined;
  } else if (/etsy/.test(host)) {
    slug = parts[0] === 'listing' ? parts[2] : undefined;
  } else if (/temu|shein/.test(host)) {
    slug = parts[parts.length - 1]?.replace(/-(g|p)-\d+\.html$/i, '').replace(/\.html$/i, '');
  } else {
    slug = [...parts].reverse().find((p) => /[a-z]-[a-z]/i.test(p));
  }
  if (!slug || !/[a-z]{3}/i.test(slug)) return null;
  const title = slug.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim();
  return title.length >= 6 ? title : null;
}

/** Follows a store share link (a.co/d/…, amzn.to/…) through store hosts only, to a URL with a name in it. */
export async function resolveStoreLink(
  url: URL,
  fetchImpl: typeof fetch = fetch,
  { hops = 5, timeoutMs = 4000 } = {}
): Promise<URL | null> {
  let current: URL | null = url;
  const deadline = Date.now() + timeoutMs;
  for (let i = 0; current && i < hops; i++) {
    if (!STORE_SHORT_HOSTS.test(current.hostname)) return current;
    const left = deadline - Date.now();
    if (left <= 0) return null;
    let res: Response;
    try {
      res = await fetchImpl(current.toString(), { redirect: 'manual', signal: AbortSignal.timeout(left) });
    } catch {
      return null;
    }
    const location = res.headers.get('location');
    current = location ? isStoreUrl(new URL(location, current).toString()) : null;
  }
  return current && !STORE_SHORT_HOSTS.test(current.hostname) ? current : null;
}

export interface AlternativeQuery {
  /** What to search AliExpress for. */
  query: string;
  /** Words results must not contain: copies that use the brand's name are replicas. */
  brands: string[];
  /** The name as the shopper gave it (or as the store's URL spells it), for the page heading. */
  label: string;
}

/** Brands whose names replica listings borrow; matched even when typed in lower case. */
const COPIED_BRANDS = new Set(
  'dyson airwrap supersonic stanley quencher apple airpods airtag magsafe iphone ipad lululemon yeti owala nike adidas jordan samsung sony bose beats jbl anker ninja kitchenaid theragun oura ugg crocs hydroflask chanel gucci dior prada rolex cartier vuitton lv hermes birkenstock lego nintendo playstation xbox gopro dji garmin fitbit kindle roomba vitamix nespresso keurig zara sephora tilbury olaplex ghd revlon cosrx laneige'.split(' ')
);
/** Capitalised first words that describe a product rather than name a brand. */
const GENERIC_FIRST = new Set(
  'wireless portable electric smart mini led usb bluetooth stainless magnetic cordless rechargeable waterproof foldable adjustable kids baby men women mens womens large small digital automatic manual cotton silicone leather wooden glass ceramic steel gaming travel car home kitchen office outdoor indoor pet dog cat baby summer winter heated cooling'.split(' ')
);

/**
 * Store titles lead with the brand ("Stanley Quencher H2.0 40oz Tumbler"), and a
 * typed name usually does too when it is capitalised. Generic names ("Wireless
 * earbuds") have no brand to drop.
 */
export function alternativeQuery(name: string, fromStoreUrl: boolean): AlternativeQuery | null {
  const label = name.replace(/\s+/g, ' ').trim().slice(0, 120);
  const ws = words(label);
  if (!ws.length) return null;
  const first = ws[0];
  const firstIsBrand =
    ws.length >= 2 && !GENERIC_FIRST.has(first.toLowerCase()) && !/^\d/.test(first) && (fromStoreUrl || /^\p{Lu}/u.test(first));
  const brands = new Set<string>(ws.map((w) => w.toLowerCase()).filter((w) => COPIED_BRANDS.has(w)));
  if (firstIsBrand) brands.add(first.toLowerCase());
  // Product-line names (FreeSip, AirPods) are trademarks too, and replicas borrow them.
  for (const w of ws) if (/^\p{Lu}\p{Ll}+\p{Lu}/u.test(w)) brands.add(w.toLowerCase());
  const rest = ws.filter(
    (w) =>
      !brands.has(w.toLowerCase()) &&
      !STOP.has(w.toLowerCase()) &&
      !/^[A-Z]{1,3}$/.test(w) &&
      (UNIT_RE.test(w) || !MODEL_RE.test(w))
  );
  const query = rest.slice(0, 6).join(' ').toLowerCase();
  if (query.length < 3) return null;
  return { query, brands: [...brands], label };
}

export function mentionsBrand(title: string, brands: string[]): boolean {
  return brands.some((b) => {
    const esc = b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^\\p{L}\\p{N}])${esc}([^\\p{L}\\p{N}]|$)`, 'iu').test(title);
  });
}

const ACCESSORY_RE =
  /\b(replacement|accessor(y|ies)|compatible with|lids?|straws?|toppers?|boots?|sleeves?|covers?|cases?|holders?|stickers?|decals?|charms?|spare|parts?|refills?|adapters?|stands?|mounts?|protectors?|pouch(es)?|bags? for)\b|^\s*(\d+\s*(pcs|pc|pack)\s+)?for\s/i;

/**
 * Searches for a product also return the things sold for it (lids, cases,
 * straws), which are cheap enough to make "starts at" meaningless. Keep only
 * listings that are the product: no accessory words the query did not ask for,
 * nothing under a third of the median price, one listing per title.
 */
export function keepTheProduct<T extends { title: string; price: number }>(products: T[], query: string): T[] {
  const askedForAccessory = ACCESSORY_RE.test(query);
  const items = askedForAccessory ? products : products.filter((p) => !ACCESSORY_RE.test(p.title));
  const prices = items.map((p) => p.price).filter((n) => n > 0).sort((a, b) => a - b);
  const median = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
  const seen = new Set<string>();
  return items.filter((p) => {
    const key = p.title.toLowerCase().replace(/\W+/g, ' ').trim().slice(0, 60);
    if (seen.has(key) || p.price < median / 3) return false;
    seen.add(key);
    return true;
  });
}
