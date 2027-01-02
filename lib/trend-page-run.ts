/**
 * The daily trend-page run for one region: re-read pages that are due, then
 * build new ones from the best candidates while the region has room. A page is
 * saved `held` (served noindex, not listed) until it passes every gate.
 */
import { currentSweep } from './ali-limiter';
import { getRegion } from './regions';
import { coverageList, radarFor } from './trend-engine';
import { coveredBy } from './trend-radar';
import { GEO_REGION } from './trend-radar';
import { announce } from './indexnow-announce';
import { SITE_URL } from './seo';
import { looksLikeProduct } from './trending-now';
import { SEEDS } from './trend-signals';
import { regionKeywords } from './trend-store';
import { MATCH_VERSION } from './topic-match';
import { buildTrendBody } from './trend-page-build';
import { listTrendPages, saveTrendPage, type StoredTrendPage } from './trend-page-store';
import { gateProblems, isDue, keptBody, mayReturn, nextStatus, orderCandidates, roomLeft, topicProblems, trendSlug, type TrendPageStatus } from './trend-page';

/** Pages re-read and new topics tried per region per run; the region's share of the time usually ends the re-reads first. */
export const RECHECKS_PER_RUN = 12;
export const NEW_TRIES_PER_RUN = 3;

export interface RunOutcome { region: string; slug: string; topic: string; was: TrendPageStatus | 'new'; now: TrendPageStatus; problems: string[] }

export interface RunOptions {
  gatewayToken?: string;
  dry?: boolean;
  deadline: number;
  landed?: string[];
  /** Only re-read the pages that exist. */
  recheckOnly?: boolean;
}

export async function runTrendPages(
  sql: any,
  region: string,
  opts: RunOptions
): Promise<RunOutcome[]> {
  const out = await settleRegion(sql, region, opts);
  const wentLive = out.filter((o) => o.now === 'live' && o.was !== 'live');
  if (!opts.dry && wentLive.length) await announce(sql, wentLive.map((o) => `${SITE_URL}/${region}/trend/${o.slug}`));
  return out;
}

/** Product types found in TikTok videos from the last week, newest first, for the region's country. */
export async function tiktokTopics(sql: any, region: string): Promise<string[]> {
  const geo = Object.entries(GEO_REGION).find(([, r]) => r === region)?.[0];
  if (!geo) return [];
  const rows: Array<{ keyword: string }> = await sql`
    SELECT keyword FROM trend_keywords WHERE geo = ${geo} AND source = 'tiktok' AND added_on >= CURRENT_DATE - 7
    ORDER BY added_on DESC, keyword`.catch(() => []);
  return rows.map((r) => r.keyword);
}

async function settleRegion(
  sql: any,
  region: string,
  opts: RunOptions
): Promise<RunOutcome[]> {
  const lang = getRegion(region).lang;
  const today = new Date().toISOString().slice(0, 10);
  const out: RunOutcome[] = [];
  const pages = await listTrendPages(sql, region);
  for (const p of pages) if (mayReturn(p, today)) p.status = 'held';
  const liveOn = pages.map((p) => p.liveOn);
  const live = () => pages.filter((p) => p.status === 'live');
  const others = (slug: string) => live().filter((p) => p.slug !== slug).map((p) => ({ slug: p.slug, topic: p.topic, ids: p.body.listings.map((l) => l.id) }));

  const listed = await regionKeywords(sql, region).then((k) => new Set([...SEEDS, ...k])).catch((e) => {
    console.warn('[trend-pages] keyword list', region, String(e).slice(0, 160));
    return null;
  });
  const tiktok = await tiktokTopics(sql, region);

  const settle = async (prev: StoredTrendPage | null, slug: string, topic: string, source: StoredTrendPage['body']['source']) => {
    const read = await buildTrendBody(sql, { topic, region, source, gatewayToken: opts.gatewayToken, knownName: prev?.body.name, dry: opts.dry });
    // Reviews and prices read after AliExpress stopped answering are no reason to take a live page down.
    if (currentSweep()?.stopped) throw new Error('AliExpress calls stopped');
    const { body, problems: unmatched } = prev?.status === 'live' ? keptBody(prev.body, read) : { body: read, problems: [] };
    const problems = [...unmatched, ...gateProblems(body, lang, others(slug))];
    const base = prev ?? { status: 'held' as const, createdOn: today, liveOn: null, refreshedOn: today };
    const status = nextStatus(base, problems, roomLeft(liveOn, today), today);
    if (status === 'live' && base.status !== 'live') liveOn.push(today);
    if (!opts.dry) await saveTrendPage(sql, { slug, region, topic, status, body, problems });
    const stored: StoredTrendPage = { slug, region, topic, status, body, problems, createdOn: base.createdOn, liveOn: status === 'live' ? base.liveOn ?? today : base.liveOn, refreshedOn: today };
    const i = pages.findIndex((p) => p.slug === slug);
    if (i >= 0) pages[i] = stored; else pages.push(stored);
    out.push({ region, slug, topic, was: prev ? prev.status : 'new', now: status, problems });
  };

  // Such a page is never re-read, so it cannot go live and takes no turn from the others. It expires as usual.
  const offList = (p: StoredTrendPage) => topicProblems(p.status, p.topic, listed).length > 0;
  if (listed) {
    for (const p of pages.filter(offList)) {
      const problems = topicProblems(p.status, p.topic, listed);
      const status = nextStatus(p, problems, { today: 0, week: 0 }, today);
      if (status === p.status && p.problems.join() === problems.join()) continue;
      if (!opts.dry) await saveTrendPage(sql, { ...p, status, problems });
      out.push({ region, slug: p.slug, topic: p.topic, was: p.status, now: status, problems });
      Object.assign(p, { status, problems });
    }
  }

  // Live pages first: those whose listings an older rule chose, then those past their refresh date. Then held pages, oldest first.
  const oldRule = (p: StoredTrendPage) => p.status !== 'retired' && p.body.match !== MATCH_VERSION;
  const turn = (p: StoredTrendPage) => (p.status !== 'live' ? 2 : oldRule(p) ? 0 : 1);
  const due = pages
    .filter((p) => (isDue(p, today) || oldRule(p)) && !offList(p))
    .sort((a, b) => turn(a) - turn(b) || a.refreshedOn.localeCompare(b.refreshedOn))
    .slice(0, RECHECKS_PER_RUN);
  for (const p of due) {
    if (Date.now() > opts.deadline) return out;
    await settle(p, p.slug, p.topic, tiktok.includes(p.topic) ? 'tiktok' : p.body.source).catch((e) => console.warn('[trend-pages] recheck', p.slug, String(e).slice(0, 160)));
  }

  if (opts.recheckOnly || roomLeft(liveOn, today).week <= 0) return out;
  const radar = await radarFor(sql, region, 40).catch(() => []);
  const coverage = coverageList();
  const landed = opts.landed ?? [];
  const candidates = orderCandidates({
    tiktok,
    landed,
    radar,
    taken: new Set(pages.map((p) => p.slug)),
    covered: (t) => !!coveredBy(t, region, coverage),
  }).filter((c) => looksLikeProduct(c.topic, new Set()));

  for (const c of candidates.slice(0, NEW_TRIES_PER_RUN)) {
    if (Date.now() > opts.deadline) break;
    await settle(null, trendSlug(c.topic), c.topic, c.source).catch((e) => console.warn('[trend-pages] new', c.topic, String(e).slice(0, 160)));
  }
  return out;
}
