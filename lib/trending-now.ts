import { worthScanning } from './trend-signals';
import { GEO_REGION, topicOf } from './trend-radar';

export interface TrendingNowItem { term: string; traffic: number }

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();

/** Item titles and their approximate search counts ("200+" reads as 200) from Google's "Trending now" feed. */
export function parseTrendingRss(xml: string): TrendingNowItem[] {
  const out: TrendingNowItem[] = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const term = decode(/<title>([\s\S]*?)<\/title>/.exec(item)?.[1] ?? '');
    const traffic = Number((/<ht:approx_traffic>([\d,.]+)/.exec(item)?.[1] ?? '0').replace(/[,.]/g, ''));
    if (term) out.push({ term, traffic });
  }
  return out;
}

/** Shaped like a product search: the same rules as a rising query, minus the rise. */
export const looksLikeProduct = (term: string, known: Set<string>) => worthScanning(term, Infinity, known);

/** One-word feed entries are nearly always a name or an event (g20, meta, nvda) that some listing happens to carry. */
export const trendingTerm = (term: string, known: Set<string>) => looksLikeProduct(term, known) && term.trim().split(/\s+/).length >= 2;

/** Listings that name every word of the term. Fuzzy search returns something for "seahawks schedule"; this does not. */
export function listingsNaming(term: string, listings: Array<{ title: string; originalTitle?: string }>): number {
  return listings.filter((p) => topicOf(p.originalTitle || p.title, [term]) === term || topicOf(p.title, [term]) === term).length;
}

export const MIN_NAMED_LISTINGS = 3;

const FILLER = new Set(['for', 'with', 'and', 'the', 'men', 'women', 'mens', 'womens', 'unisex', 'new', 'pcs', 'set', 'piece', 'pieces', 'style', 'high', 'quality', 'portable', 'adjustable', 'reusable', 'large', 'small', 'home', 'office', 'winter', 'summer', 'gift', 'gifts', 'free', 'shipping', 'hot', 'sale', 'fashion', 'women\'s', 'men\'s']);

const tokens = (title: string) =>
  title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && /^[a-z]{2}/.test(w) && !FILLER.has(w));

/**
 * Two-word phrases that name what assistants send people to: each chosen phrase covers the most landed
 * products not covered yet, and needs at least two of them, so one odd listing never becomes a keyword.
 */
export function landingPhrases(products: Array<{ id: string; title: string }>, max = 6): string[] {
  const byPhrase = new Map<string, Set<string>>();
  for (const p of products) {
    const w = tokens(p.title);
    for (let i = 0; i + 1 < w.length; i++) {
      if (w[i] === w[i + 1]) continue;
      const phrase = `${w[i]} ${w[i + 1]}`;
      byPhrase.set(phrase, (byPhrase.get(phrase) ?? new Set()).add(p.id));
    }
  }
  const covered = new Set<string>();
  const out: string[] = [];
  while (out.length < max) {
    let best: [string, number] | null = null;
    for (const [phrase, ids] of byPhrase) {
      const n = [...ids].filter((id) => !covered.has(id)).length;
      if (n >= 2 && (!best || n > best[1] || (n === best[1] && phrase < best[0]))) best = [phrase, n];
    }
    if (!best) break;
    out.push(best[0]);
    for (const id of byPhrase.get(best[0])!) covered.add(id);
    byPhrase.delete(best[0]);
  }
  return out;
}

const LISTING_TYPE_RULES = `Below are product listing titles from AliExpress, in any language. For each, name the product as the plain English words a shopper would type into AliExpress search: two or three lower-case words naming one specific product type (like "lace front wig", "heated gloves" or "ai voice robot"), never a material or feature on its own (like "human hair", "stainless steel" or "non slip"), never a category, no brand, model number, colour or size. Give products of the same type exactly the same words.`;

const SEARCH_TERM_RULES = `Below are search terms trending on Google. For each, if the people searching it want to buy one kind of physical product, name that product type as two or three lower-case English words. If the term is about a person, film, show, game, team, match, event, place, company or news story, answer "".`;

const numbered = (rules: string, lines: string[]) => [
  {
    type: 'text' as const,
    text: `${rules}\nReturn ONLY a JSON object with every number as a key and its answer as a string, like {"1": "...", "2": "..."}.\n\n${lines.map((l, i) => `${i + 1}. ${l.replace(/\s+/g, ' ').slice(0, 200)}`).join('\n')}`,
  },
];
export const listingTypeContent = (titles: string[]) => numbered(LISTING_TYPE_RULES, titles);
export const searchTermContent = (terms: string[]) => numbered(SEARCH_TERM_RULES, terms);

export interface LandingType {
  type: string;
  /** Only the geos whose region the landings came to. */
  geos: string[];
  /** Landed listings of this type, with their titles. */
  products: Array<{ id: string; title: string }>;
}

/**
 * Product types assistants sent people to, most landed products first. A type needs at least two
 * landed products, so one odd listing never becomes a keyword. The cap is per geo, so the region
 * with the most landings does not crowd out the rest.
 */
export function landingTypes(products: Array<{ id: string; region: string; title: string; type: string }>, maxPerGeo = 6): LandingType[] {
  const byType = new Map<string, { products: Map<string, string>; geos: Set<string> }>();
  for (const p of products) {
    const geo = Object.keys(GEO_REGION).find((g) => GEO_REGION[g] === p.region);
    if (!p.type || !geo) continue;
    const t = byType.get(p.type) ?? { products: new Map(), geos: new Set() };
    t.products.set(p.id, p.title);
    t.geos.add(geo);
    byType.set(p.type, t);
  }
  const used: Record<string, number> = {};
  return [...byType]
    .filter(([, t]) => t.products.size >= 2)
    .sort((a, b) => b[1].products.size - a[1].products.size || a[0].localeCompare(b[0]))
    .map(([type, t]) => ({
      type,
      geos: [...t.geos].sort().filter((g) => (used[g] = (used[g] ?? 0) + 1) <= maxPerGeo),
      products: [...t.products].map(([id, title]) => ({ id, title })),
    }))
    .filter((t) => t.geos.length);
}
