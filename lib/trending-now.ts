import { worthScanning } from './trend-signals';
import { topicOf } from './trend-radar';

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
