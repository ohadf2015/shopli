/**
 * YouTube's most popular videos per country (YouTube Data API v3,
 * videos.list with chart=mostPopular, 1 quota unit per call). Product names in
 * trending video titles often show up before they trend in search.
 *
 * Off unless TREND_YOUTUBE=1 and YOUTUBE_API_KEY are both set: the key is a new
 * secret, so the source stays dormant until one is added in Vercel.
 */
import { landingPhrases, looksLikeProduct } from './trending-now';

export const youtubeEnabled = () => process.env.TREND_YOUTUBE === '1' && !!process.env.YOUTUBE_API_KEY;

/** Video titles from one page of the chart. Category 26 is Howto & Style, 22 People & Blogs, 28 Science & Technology. */
export async function mostPopularTitles(regionCode: string, categoryId = '26', key = process.env.YOUTUBE_API_KEY || ''): Promise<Array<{ id: string; title: string }>> {
  if (!key) return [];
  const q = new URLSearchParams({ part: 'snippet', chart: 'mostPopular', regionCode, videoCategoryId: categoryId, maxResults: '50', key });
  const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?${q}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`youtube ${r.status}`);
  const data: any = await r.json();
  return (data?.items || []).map((v: any) => ({ id: String(v?.id || ''), title: String(v?.snippet?.title || '') })).filter((v: { id: string; title: string }) => v.id && v.title);
}

/** Two-word phrases at least two trending videos share, shaped like a product search. */
export function videoPhrases(videos: Array<{ id: string; title: string }>, known: Set<string>, max = 6): string[] {
  return landingPhrases(videos, max * 2).filter((p) => looksLikeProduct(p, known)).slice(0, max);
}
