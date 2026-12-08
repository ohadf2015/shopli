import { getAllCollections } from './collections';
import { getAllMoodboardSlugs } from './moodboards';
import { getAllComparisonSlugs } from './comparisons';
import { ALL_REGIONS } from './regions';
import { GIFT_THEMES } from './gifts';

/**
 * Pages whose first render is a slow chain of live AliExpress searches (mood
 * boards 16s, winter 17s, trending 13s, collections 6s, compare 5s measured
 * cold). Prices stay cached for ~40 minutes (PRICE_PAGE_CACHE), so a cron that
 * re-requests them more often than that keeps visitors on the cached path
 * without lengthening the window. IL is the market that earns, so it gets
 * every page; the other regions get their home page, trending and winter hubs.
 * Home and /deals come first: they are where most visits start, and a cold one took 3-4s.
 */
export function prewarmPaths(): string[] {
  const paths: string[] = [];
  for (const { code } of ALL_REGIONS) {
    paths.push(`/${code}`, `/${code}/trending`, `/${code}/winter`);
  }
  paths.push('/deals');
  // Gift edits are each a few live searches; Israel is the market that earns, so only it is kept warm.
  paths.push(...GIFT_THEMES.map((t) => `/il/gifts/${t.slug}`));
  paths.push(
    ...getAllMoodboardSlugs().map((s) => `/il/mood/${s}`),
    ...getAllComparisonSlugs().map((s) => `/il/compare/${s}`),
    ...getAllCollections().filter((c) => c.keywords && c.keywords.length > 0).map((c) => `/il/collection/${c.slug}`)
  );
  return paths;
}

/** Hits `paths` with a few requests in flight and stops starting new ones at `deadline` (epoch ms). */
export async function warmPaths(
  base: string,
  paths: string[],
  deadline: number,
  concurrency = 4,
  fetcher: typeof fetch = fetch
): Promise<{ warmed: number; failed: number; skipped: number }> {
  let next = 0;
  let warmed = 0;
  let failed = 0;
  const worker = async () => {
    while (next < paths.length && Date.now() < deadline) {
      const path = paths[next++];
      try {
        const res = await fetcher(base + path, { headers: { 'user-agent': 'ShopliPrewarm/1.0' }, signal: AbortSignal.timeout(40000) });
        await res.arrayBuffer();
        if (res.ok) warmed++;
        else failed++;
      } catch {
        failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { warmed, failed, skipped: paths.length - next };
}
