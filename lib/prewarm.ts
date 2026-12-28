import { getAllCollections } from './collections';
import { getAllMoodboardSlugs } from './moodboards';
import { comparisonServes, comparisons } from './comparisons';
import { ALL_REGIONS } from './regions';
import { COLLECTION_CONTENT } from './collection-content';
import { liveGiftThemes } from './gifts';
import { liveThemes } from './trend-themes';
import { allBlogPostsLive, blogPostNativeRegions } from './blog';

/**
 * Pages whose first render is a slow chain of live AliExpress searches (mood
 * boards 16s, winter 17s, trending 13s, collections 6s, compare 5s measured
 * cold). Prices stay cached for ~70 minutes (PRICE_PAGE_CACHE), so a cron that
 * re-requests them more often than that keeps visitors on the cached path
 * without lengthening the window. IL is the market that earns, so it gets
 * every page; the other regions get their home page, trending and winter hubs.
 * Home and /deals come first: they are where most visits start, and a cold one took 3-4s.
 * The editorial collections (the ones with a guide and several searches each) are also
 * warmed in every other region, after IL: measured cold on 2026-12-08, /eu/collection/home-gym
 * took 2.6 s and wireless-audio 4.1 s, against 0.6 s warm. Listed last, so the deadline
 * cuts them off before it cuts anything that earns.
 * The CDN caches per edge region and this cron fetches from fra1, so only visitors served by
 * fra1 see the warm copy; US and UK visitors arrive through iad1/lhr1 and were MISS on every
 * warmed path, so only the answers behind their pages are warmed (answerWarmPaths).
 */
const WARM_REGIONS = ALL_REGIONS.filter(({ code }) => code !== 'us' && code !== 'uk');

export function prewarmPaths(): string[] {
  const paths: string[] = [];
  for (const { code } of WARM_REGIONS) {
    paths.push(`/${code}`, `/${code}/trending`, `/${code}/winter`);
  }
  paths.push('/deals');
  // Gift edits are each a few live searches; Israel is the market that earns, so only it is kept warm.
  paths.push(...liveGiftThemes().map((t) => `/il/gifts/${t.slug}`), ...liveThemes('il').map((t) => `/il/trend/${t.slug}`));
  paths.push(
    ...getAllMoodboardSlugs().map((s) => `/il/mood/${s}`),
    ...comparisons.filter((c) => comparisonServes(c, 'il')).map((c) => `/il/compare/${c.slug}`),
    ...getAllCollections().filter((c) => c.keywords && c.keywords.length > 0).map((c) => `/il/collection/${c.slug}`)
  );
  for (const { code } of WARM_REGIONS) {
    if (code === 'il') continue;
    paths.push(...Object.keys(COLLECTION_CONTENT).map((slug) => `/${code}/collection/${slug}`));
  }
  return paths;
}

const US_UK_PATHS = ['/us', '/uk', '/us/trending', '/uk/trending'];
const TICK_MS = 15 * 60_000;

/**
 * US and UK renders run in fra1 too, so warming them there fills the shared api_cache for misses at
 * any edge. Every fifth 15-minute tick: stored prices die after 70 minutes, and an earlier render
 * would serve them stale and refresh only three. The tick in the query makes the CDN miss.
 */
export function answerWarmPaths(now: number): string[] {
  const tick = Math.floor(now / TICK_MS);
  return tick % 5 === 0 ? US_UK_PATHS.map((p) => `${p}?warm=${tick}`) : [];
}

const GUIDES_PER_TICK = 6;

/**
 * Guides are static pages that rebuild behind a visit, so a quiet one would keep its prices for weeks.
 * A few per tick walks every guide in its own language a few times a day.
 */
export async function guideWarmPaths(now: number): Promise<string[]> {
  const all = (await allBlogPostsLive()).flatMap((p) => blogPostNativeRegions(p).map((r) => `/${r}/blog/${p.slug}`));
  const start = (Math.floor(now / TICK_MS) * GUIDES_PER_TICK) % all.length;
  return [...all, ...all].slice(start, start + GUIDES_PER_TICK);
}

/** A new deployment empties the CDN; a MISS on the first page means everything is cold again. */
export async function cdnWasPurged(base: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetcher(base + prewarmPaths()[0], { headers: { 'user-agent': 'ShopliPrewarm/1.0' }, signal: AbortSignal.timeout(40000) });
    await res.arrayBuffer();
    const cache = res.headers.get('x-vercel-cache');
    return cache !== 'HIT' && cache !== 'STALE';
  } catch {
    return true;
  }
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
