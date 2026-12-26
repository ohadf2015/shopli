import { isPastedLink, searchKey } from './search-results';

/** The last few searches in a region, kept in this browser only. */
export const MAX_RECENT = 6;
const keyOf = (region: string) => `shopli_searches_${region}`;

export function readSearches(region: string): string[] {
  try {
    const held: unknown = JSON.parse(localStorage.getItem(keyOf(region)) || '[]');
    return Array.isArray(held) ? held.filter((s): s is string => typeof s === 'string' && !!s).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

/** Newest first, each once. Pasted links are not searches. */
export function withSearch(held: string[], q: string): string[] {
  const text = q.replace(/\s+/g, ' ').trim().slice(0, 64);
  if (text.length < 2 || isPastedLink(text)) return held;
  return [text, ...held.filter((s) => searchKey(s) !== searchKey(text))].slice(0, MAX_RECENT);
}

export function rememberSearch(region: string, q: string) {
  try {
    localStorage.setItem(keyOf(region), JSON.stringify(withSearch(readSearches(region), q)));
  } catch {
    /* storage full or blocked: searching still works */
  }
}

export function forgetSearches(region: string) {
  try {
    localStorage.removeItem(keyOf(region));
  } catch {
    /* nothing to forget */
  }
}
