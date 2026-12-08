/**
 * Google Trends, read only from the public "Trending now" RSS feed
 * (https://trends.google.com/trending/rss?geo=XX), which takes one parameter
 * and lists the searches that started trending in a country, with their
 * approximate search counts. The undocumented /trends/api/explore endpoints the
 * scan used before are not read any more: robots.txt disallows them and Google's
 * terms restrict automated access to them.
 *
 * The feed names few products on most days. That is fine: the trend radar also
 * scores sales speed from our own order readings, which needs no search data.
 */
import { parseTrendingRss, type TrendingNowItem } from './trending-now';
import { topicOf } from './trend-radar';
import type { Signal } from './trend-signals';

export const TRENDING_RSS = (geo: string) => `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;

export async function fetchTrendingNow(geo: string): Promise<TrendingNowItem[]> {
  const r = await fetch(TRENDING_RSS(geo), {
    headers: { 'user-agent': 'ShopliBot/1.0 (+https://www.tryshopli.com/agents)' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`rss ${r.status}`);
  return parseTrendingRss(await r.text());
}

/** Approximate searches that read as a level of 1. */
export const TRAFFIC_UNIT = 10_000;

/**
 * Readings for the keywords the feed names today. A keyword counts when a feed
 * entry contains all of its words ("heated vest" in "best heated vest"). Its
 * level is the entry's approximate searches over TRAFFIC_UNIT; growth compares
 * that with its highest level in the earlier days given, and a keyword with no
 * reading in those days counts as doubling. It is "starting" on the first day
 * the feed names it after at least two days without it.
 */
export function rssSignals(geo: string, items: TrendingNowItem[], keywords: string[], history: Signal[]): Signal[] {
  const prior = new Map<string, number>();
  for (const h of history) {
    if (h.geo !== geo) continue;
    prior.set(h.keyword, Math.max(prior.get(h.keyword) ?? 0, h.level));
  }
  const out: Signal[] = [];
  for (const k of [...new Set(keywords.map((x) => x.trim().toLowerCase()).filter(Boolean))]) {
    const traffic = items.filter((i) => topicOf(i.term, [k]) === k).reduce((n, i) => Math.max(n, i.traffic), 0);
    if (!traffic) continue;
    const level = Math.round((traffic / TRAFFIC_UNIT) * 1000) / 1000;
    const before = prior.get(k);
    const growth = before ? Math.round((level / before) * 100) / 100 : 2;
    out.push({ geo, keyword: k, level, growth });
  }
  return out;
}

/** First day in the feed after at least two days without it, from the earlier readings of that keyword. */
export function rssStarting(signal: Signal, history: Array<Signal & { seenOn: string }>, today: string): boolean {
  const days = history.filter((h) => h.geo === signal.geo && h.keyword === signal.keyword && h.seenOn < today).map((h) => h.seenOn).sort();
  if (!days.length) return true;
  const last = Date.parse(days[days.length - 1]);
  return (Date.parse(today) - last) / 86400000 >= 3;
}
