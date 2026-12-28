/**
 * One read of the trend pipeline for the admin panel and the daily email: what each source found,
 * which pages went live and when they were pushed, why the rest are held, and what has gone quiet.
 */
import { SITE_URL } from './seo';
import { readRuns, type SourceRun } from './source-runs';

export interface SourceHealth {
  source: string;
  /** ISO date of the newest reading, or null if there has never been one. */
  last: string | null;
  lastDay: number;
  lastWeek: number;
  /** The feed's newest run, for feeds that note them. `last` is the last time it found something. */
  run?: SourceRun;
}

export interface LivePage {
  region: string;
  slug: string;
  topic: string;
  source: string;
  liveOn: string;
  pushedOn: string | null;
  /** Days from the day we first saw its TikTok video to the day the page went live, for TikTok topics. */
  daysToLive: number | null;
}

export interface TrendMonitor {
  at: string;
  sources: SourceHealth[];
  newKeywords: Array<{ keyword: string; source: string; geos: number }>;
  rising: Array<{ keyword: string; url: string; viewsPerDay: number }>;
  live: LivePage[];
  /** Held pages re-read in the last day, so a fixed cause stops counting once they are re-read. */
  held: { count: number; problems: Array<{ problem: string; pages: number }> };
  alerts: string[];
}

/** How long each source may go without a good run (or, for one that notes no runs, without a reading) before the email calls it broken. */
export const QUIET_DAYS: Record<string, number> = { tiktok: 2, 'google-trends': 1, 'trend-pages': 1, 'keywords:assistant-landing': 2 };

/** Where to look when a feed that runs outside the site goes silent. */
const RUNS_ON: Record<string, string> = { tiktok: 'it runs on the Mac at 19:30, log in ~/.cache/shopli-social/run.log' };

/** What is wrong with one source today, or null. A feed that ran well and found nothing new is fine. */
function silence(source: string, s: SourceHealth | undefined, days: number, today: number): string | null {
  const age = (d: string | null | undefined) => (d ? (today - Date.parse(d.slice(0, 10))) / 86400000 : Infinity);
  const where = RUNS_ON[source] ? ` (${RUNS_ON[source]})` : '';
  const run = s?.run;
  // Before a feed's first noted run, its last reading is all there is to go on.
  if (!run) return age(s?.last) > days ? `${source}: nothing recorded ${s?.last ? `since ${s.last}` : 'ever'}${where}` : null;
  const good = [run.okAt?.slice(0, 10), s?.last].filter(Boolean).sort().pop() as string | undefined;
  if (age(good) <= days) return null;
  const since = good ? `no good run since ${good}` : 'no good run yet';
  return age(run.ranAt) <= days ? `${source}: ${since}, the last one failed: ${run.note || 'nothing read'}${where}` : `${source}: ${since}, and it has not run since ${run.ranAt.slice(0, 10)}${where}`;
}

export function alertsFor(m: Pick<TrendMonitor, 'sources' | 'held' | 'live'>, today: string): string[] {
  const out: string[] = [];
  const t = Date.parse(today);
  for (const [source, days] of Object.entries(QUIET_DAYS)) {
    const problem = silence(source, m.sources.find((x) => x.source === source), days, t);
    if (problem) out.push(problem);
  }
  const named = m.held.problems.find((p) => p.problem.startsWith('name:'));
  if (named && m.held.count && named.pages / m.held.count > 0.5) out.push(`${named.pages} of ${m.held.count} held pages have no name in their language: the naming model is failing`);
  const unpushed = m.live.filter((p) => !p.pushedOn || p.pushedOn < p.liveOn);
  if (unpushed.length) out.push(`${unpushed.length} live page(s) not sent to IndexNow since going live: ${unpushed.map((p) => `${p.region}/${p.slug}`).join(', ')}`);
  return out;
}

const day = (d: unknown) => (d ? new Date(d as string).toISOString().slice(0, 10) : null);

export async function readTrendMonitor(sql: any, now = new Date()): Promise<TrendMonitor> {
  const safe = <T>(p: Promise<T>, empty: T) => p.catch((e) => { console.warn('[trend-monitor]', String(e).slice(0, 120)); return empty; });
  await sql`CREATE TABLE IF NOT EXISTS indexnow_sent (url TEXT PRIMARY KEY, sent_on DATE NOT NULL DEFAULT CURRENT_DATE)`;
  const [kw, signals, videos, pagesRun, fresh, rising, live, held, runs] = await Promise.all([
    safe(sql`SELECT source, max(added_on) AS last, count(*) FILTER (WHERE added_on >= CURRENT_DATE - 1) AS d, count(*) FILTER (WHERE added_on >= CURRENT_DATE - 7) AS w FROM trend_keywords GROUP BY source`, []),
    safe(sql`SELECT max(seen_on) AS last, count(*) FILTER (WHERE seen_on >= CURRENT_DATE - 1) AS d, count(*) FILTER (WHERE seen_on >= CURRENT_DATE - 7) AS w FROM trend_signals`, []),
    safe(sql`SELECT max(last_seen) AS last, count(*) FILTER (WHERE first_seen >= now() - interval '1 day') AS d, count(*) FILTER (WHERE first_seen >= now() - interval '7 days') AS w FROM trend_videos`, []),
    safe(sql`SELECT max(refreshed_on) AS last, count(*) FILTER (WHERE refreshed_on >= CURRENT_DATE - 1) AS d, count(*) FILTER (WHERE refreshed_on >= CURRENT_DATE - 7) AS w FROM trend_pages`, []),
    safe(sql`SELECT keyword, source, count(*) AS geos FROM trend_keywords WHERE added_on >= CURRENT_DATE - 1 GROUP BY keyword, source ORDER BY source, keyword LIMIT 40`, []),
    safe(sql`SELECT DISTINCT ON (keyword) keyword, url, views_per_day FROM trend_videos WHERE first_seen >= now() - interval '7 days' ORDER BY keyword, views_per_day DESC`, []),
    safe(sql`SELECT p.region, p.slug, p.topic, p.body->>'source' AS source, p.live_on, s.sent_on,
        (SELECT min(v.first_seen) FROM trend_videos v WHERE v.keyword = p.topic) AS first_seen
      FROM trend_pages p LEFT JOIN indexnow_sent s ON s.url = ${SITE_URL + '/'} || p.region || '/trend/' || p.slug
      WHERE p.status = 'live' ORDER BY p.live_on DESC`, []),
    safe(sql`SELECT regexp_replace(x, '[0-9.]+', 'N', 'g') AS problem, count(*) AS pages FROM trend_pages, jsonb_array_elements_text(problems) x WHERE status = 'held' AND refreshed_on >= CURRENT_DATE - 1 GROUP BY 1 ORDER BY 2 DESC`, []),
    safe(readRuns(sql), [] as SourceRun[]),
  ]);
  const heldCount = Number(((await safe(sql`SELECT count(*) AS n FROM trend_pages WHERE status = 'held' AND refreshed_on >= CURRENT_DATE - 1`, [{ n: 0 }])) as any[])[0]?.n || 0);
  const health = (source: string, r: any): SourceHealth => ({ source, last: day(r?.last), lastDay: Number(r?.d || 0), lastWeek: Number(r?.w || 0), run: runs.find((x) => x.source === source) });
  const sources: SourceHealth[] = [
    health('tiktok', (videos as any[])[0]),
    health('google-trends', (signals as any[])[0]),
    health('trend-pages', (pagesRun as any[])[0]),
    ...(kw as any[]).filter((r) => r.source !== 'tiktok').map((r) => health(`keywords:${r.source}`, r)),
  ];
  const livePages: LivePage[] = (live as any[]).map((r) => ({
    region: r.region,
    slug: r.slug,
    topic: r.topic,
    source: r.source || '',
    liveOn: day(r.live_on)!,
    pushedOn: day(r.sent_on),
    daysToLive: r.first_seen && r.live_on ? Math.max(0, Math.round((Date.parse(day(r.live_on)!) - Date.parse(day(r.first_seen)!)) / 86400000)) : null,
  }));
  const m = {
    at: now.toISOString(),
    sources,
    newKeywords: (fresh as any[]).map((r) => ({ keyword: r.keyword, source: r.source, geos: Number(r.geos) })),
    rising: (rising as any[]).map((r) => ({ keyword: r.keyword, url: r.url, viewsPerDay: Number(r.views_per_day) })).sort((a, b) => b.viewsPerDay - a.viewsPerDay),
    live: livePages,
    held: { count: heldCount, problems: (held as any[]).map((r) => ({ problem: r.problem, pages: Number(r.pages) })) },
  };
  return { ...m, alerts: alertsFor(m, now.toISOString().slice(0, 10)) };
}

export function digestText(m: TrendMonitor): string {
  const today = m.at.slice(0, 10);
  const wentLive = m.live.filter((p) => p.liveOn >= new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10));
  const lines = [
    m.alerts.length ? `Needs a look:\n${m.alerts.map((a) => `- ${a}`).join('\n')}` : 'Every source ran on time.',
    wentLive.length
      ? `Went live since yesterday:\n${wentLive.map((p) => `- ${SITE_URL}/${p.region}/trend/${p.slug} (${p.source}${p.daysToLive != null ? (p.daysToLive ? `, ${p.daysToLive} day(s) after the first video` : ', the day we saw the first video') : ''}${p.pushedOn ? ', sent to IndexNow' : ', NOT sent to IndexNow'})`).join('\n')}`
      : 'No page went live since yesterday.',
    m.rising.length ? `Rising on TikTok this week:\n${m.rising.slice(0, 10).map((r) => `- ${r.keyword}: ${r.viewsPerDay.toLocaleString('en-US')} views a day ${r.url}`).join('\n')}` : 'No rising TikTok product this week.',
    m.newKeywords.length ? `New topics:\n${m.newKeywords.map((k) => `- ${k.keyword} (${k.source})`).join('\n')}` : '',
    `Held pages re-read in the last day: ${m.held.count}${m.held.problems.length ? `, mostly ${m.held.problems.slice(0, 3).map((p) => `${p.problem} (${p.pages})`).join('; ')}` : ''}`,
    `Sources:\n${m.sources.map((s) => `- ${s.source}: ${s.run ? `ran ${s.run.ranAt.slice(0, 10)}, read ${s.run.read}, found ${s.run.found}${s.run.note ? ` (${s.run.note})` : ''}; ` : ''}last find ${s.last ?? 'never'}, ${s.lastDay} in a day, ${s.lastWeek} in a week`).join('\n')}`,
  ];
  return lines.filter(Boolean).join('\n\n');
}
