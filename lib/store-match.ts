/**
 * Finds the one offer from another store worth showing beside an AliExpress
 * item. Titles from different stores are never the same product for sure, so
 * a match is always shown as a similar item, and only when the words and the
 * price both line up.
 */

export interface MatchCandidate {
  offerId: string;
  title: string;
  price: number;
  currency: string;
}

const STOP = new Set(
  `a an and the for with of in on to by from new hot sale free shipping pcs pc set 1pc 2pcs lot style fashion women womens men mens unisex
  high quality original official store item items product products cm mm inch inches size sizes color colors colour 2024 2025 2026 2027`
    .split(/\s+/)
    .filter(Boolean)
);

/** Lower-case words that carry meaning: no stopwords, no bare numbers, at least 3 letters. */
export function titleTokens(title: string): string[] {
  const words = (title || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !STOP.has(w))
    .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  return [...new Set(words)];
}

/** Share of the AliExpress title's words that the other title also has, weighted toward its first words. */
export function matchScore(source: string[], other: string[]): number {
  if (!source.length || !other.length) return 0;
  const have = new Set(other);
  let got = 0;
  let total = 0;
  source.forEach((w, i) => {
    const weight = i < 4 ? 2 : 1;
    total += weight;
    if (have.has(w)) got += weight;
  });
  const coverage = got / total;
  // A long other title that happens to contain many words is not a closer match.
  const precision = source.filter((w) => have.has(w)).length / Math.max(other.length, 1);
  return Math.round((coverage * 0.75 + precision * 0.25) * 1000) / 1000;
}

export const MIN_SCORE = 0.45;
export const MIN_SHARED_WORDS = 2;
/** Prices further apart than this are a different kind of product. */
export const PRICE_BAND: [number, number] = [0.4, 2.5];

export function pickMatch<T extends MatchCandidate>(
  source: { title: string; price: number; currency: string },
  candidates: T[]
): (T & { score: number }) | null {
  const src = titleTokens(source.title);
  if (src.length < MIN_SHARED_WORDS || !(source.price > 0)) return null;
  let best: (T & { score: number }) | null = null;
  for (const c of candidates) {
    if (c.currency !== source.currency || !(c.price > 0)) continue;
    const ratio = c.price / source.price;
    if (ratio < PRICE_BAND[0] || ratio > PRICE_BAND[1]) continue;
    const toks = titleTokens(c.title);
    const shared = src.filter((w) => toks.includes(w)).length;
    if (shared < MIN_SHARED_WORDS) continue;
    const score = matchScore(src, toks);
    if (score < MIN_SCORE) continue;
    if (!best || score > best.score || (score === best.score && c.price < best.price)) best = { ...c, score };
  }
  return best;
}

/** Words to ask the database for: the first few meaningful ones. */
export function searchTerms(title: string, max = 6): string[] {
  return titleTokens(title).slice(0, max);
}
