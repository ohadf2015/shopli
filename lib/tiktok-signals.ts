/**
 * Products starting to sell on TikTok: recent short videos gaining views fast, read by the local
 * social runner (social/tiktok-trends.mjs) and sent to /api/admin/tiktok-signals. A video's caption
 * becomes a product type only when AliExpress has listings naming it.
 */

export interface TikTokVideo {
  url: string;
  caption: string;
  views: number;
  /** Unix seconds. */
  postedAt: number;
  duration?: number;
}

/** Older videos have already found their buyers. */
export const MAX_AGE_DAYS = 7;
export const MIN_VIEWS_PER_DAY = 5000;

export const viewsPerDay = (v: TikTokVideo, nowSec: number) => Math.round(v.views / Math.max((nowSec - v.postedAt) / 86400, 0.5));

/** Videos from the last week gaining views fastest, best first, one per URL. */
export function risingVideos(videos: TikTokVideo[], nowSec: number): Array<TikTokVideo & { viewsPerDay: number }> {
  const seen = new Set<string>();
  return videos
    .filter((v) => v && typeof v.url === 'string' && /^https:\/\/www\.tiktok\.com\/@[^/]+\/video\/\d+$/.test(v.url) && v.views > 0 && v.postedAt > 0)
    .filter((v) => nowSec - v.postedAt <= MAX_AGE_DAYS * 86400)
    .map((v) => ({ ...v, caption: String(v.caption || '').slice(0, 500), viewsPerDay: viewsPerDay(v, nowSec) }))
    .filter((v) => v.viewsPerDay >= MIN_VIEWS_PER_DAY && !seen.has(v.url) && seen.add(v.url))
    .sort((a, b) => b.viewsPerDay - a.viewsPerDay);
}

export function productTypePrompt(captions: string[]): string {
  return `Each line below is the caption of a short shopping video. For each, name the product being shown as the plain English words a shopper would type into AliExpress search: two or three lower-case words naming one specific product type (like "steam hair brush" or "cordless air duster"), never a category (like "beauty device", "kitchen gadget" or "car accessories"), no brand, no colour, no adjectives like "viral" or "best". If the caption shows no single physical product or names only a category, answer "".
Return ONLY a JSON array of strings, one per line, in order.

${captions.map((c, i) => `${i + 1}. ${c.replace(/\s+/g, ' ')}`).join('\n')}`;
}

/** The model's answer as one product type per caption; anything malformed reads as none. */
export function parseProductTypes(reply: string, count: number): string[] {
  const m = /\[[\s\S]*\]/.exec(reply || '');
  let arr: unknown[] = [];
  try {
    arr = m ? JSON.parse(m[0]) : [];
  } catch {
    arr = [];
  }
  return Array.from({ length: count }, (_, i) => {
    const t = typeof arr[i] === 'string' ? (arr[i] as string).toLowerCase().replace(/[^a-z0-9 -]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    const words = t.split(' ').filter(Boolean);
    return words.length >= 2 && words.length <= 3 ? t : '';
  });
}
