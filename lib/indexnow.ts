import { SITE_URL } from './seo';

export const INDEXNOW_KEY = '5df7423290485e30b1f7771e2370a0c0';
/** One IndexNow request takes at most 10,000 URLs. */
const MAX_PER_REQUEST = 10_000;

export function sitemapLocs(xml: string): string[] {
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1].trim()).filter((u) => u.startsWith(SITE_URL + '/'));
}

/** URLs never sent come first; then the ones sent longest ago, so every page is re-announced in turn. */
export function pickUrls(urls: string[], sentOn: Map<string, string>, refreshCap: number): string[] {
  const unique = Array.from(new Set(urls));
  const fresh = unique.filter((u) => !sentOn.has(u));
  const stale = unique
    .filter((u) => sentOn.has(u))
    .sort((a, b) => (sentOn.get(a)! < sentOn.get(b)! ? -1 : sentOn.get(a)! > sentOn.get(b)! ? 1 : 0))
    .slice(0, refreshCap);
  return [...fresh, ...stale].slice(0, MAX_PER_REQUEST);
}

export async function submitIndexNow(urls: string[]): Promise<number> {
  if (!urls.length) return 0;
  const res = await fetch('https://api.indexnow.org/IndexNow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(SITE_URL).host,
      key: INDEXNOW_KEY,
      keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
      urlList: urls,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  return res.status;
}
