/**
 * The daily loop that turns the trend radar into published guides:
 * rank topics, read live listings and buyer reviews for the top one, have the
 * model draft a guide from those facts only, check the draft, and publish it
 * when it passes. Published guides are re-measured and redrafted after
 * REFRESH_DAYS, and the ones whose readers click out most go first.
 */
import { currentSweep } from './ali-limiter';
import { getProductsByIds, searchAliExpress } from './aliexpress';
import { blogPosts } from './blog';
import { passesFeaturedGate } from './quality';
import { fetchProductReviews } from './reviews';
import { getRegion } from './regions';
import { SEEDS } from './trend-signals';
import { deviceOnly } from './early';
import { listingsNaming, looksLikeProduct } from './trending-now';
import { salesFrom } from './trend-page';
import { readTracked } from './trend-page-store';
import { announce } from './indexnow-announce';
import { SITE_URL } from './seo';
import { rankTopics, GEO_REGION, type Coverage, type RadarTopic } from './trend-radar';
import {
  articleClicks,
  ensureTrendTables,
  listArticles,
  markTried,
  readBuyers,
  readSales,
  readSearch,
  regionKeywords,
  saveArticle,
  usedTopics,
  type ArticleStatus,
} from './trend-store';
import {
  buildPrompt,
  MAX_LISTINGS,
  RISING,
  withoutTwins,
  checkDraft,
  chooseListings,
  parseDraft,
  toBlogPost,
  type ArticleDraft,
  type ArticleFacts,
  type FactListing,
} from './trend-article';

/** The model that writes. Any chat model on the Vercel AI Gateway works; set TREND_ARTICLE_MODEL to change it. */
export const DEFAULT_MODEL = 'anthropic/claude-sonnet-5.5';
export const REFRESH_DAYS = 30;
/** Regions the radar ranks topics for. */
export const ENGINE_REGIONS = Object.values(GEO_REGION);

/** Hand-written guides, as what the radar counts as already covered. A collection is a list of listings, not a guide, so it does not count. */
export function coverageList(): Coverage[] {
  return blogPosts.map((p) => ({ path: `/blog/${p.slug}`, keywords: [...p.keywords, p.slug.replace(/-/g, ' ')], regions: p.regions }));
}

export async function radarFor(sql: any, region: string, limit = 20): Promise<RadarTopic[]> {
  await ensureTrendTables(sql);
  const [search, sales, buyers, discovered, mine] = await Promise.all([
    readSearch(sql, region).catch(() => []),
    readSales(sql, region).catch(() => []),
    readBuyers(sql, region).catch(() => []),
    regionKeywords(sql, region).catch(() => []),
    listArticles(sql, region).catch(() => []),
  ]);
  const coverage = [
    ...coverageList(),
    ...mine.filter((a) => a.status === 'published').map((a) => ({ path: `/blog/${a.slug}`, keywords: [a.topic], regions: [region] })),
  ];
  return rankTopics({ region, topics: [...new Set([...SEEDS, ...discovered])], search, sales, buyers, coverage, limit });
}

/** Live listings and their reviews for `topic`: the only facts the writer gets. */
export async function gatherFacts(sql: any, topic: RadarTopic, takenSlugs: string[]): Promise<ArticleFacts> {
  const region = topic.region;
  const lang = getRegion(region).lang || 'en';
  // Matched on English titles, which name a product the same way everywhere, then read in the region's language and currency.
  const found = (await searchAliExpress(topic.topic, region, 40, 'EN').catch(() => []))
    .filter((p) => passesFeaturedGate(p) && listingsNaming(topic.topic, [p]) === 1);
  const ids = chooseListings(found, MAX_LISTINGS * 2).map((p) => p.id);
  const chosen = (await getProductsByIds(ids, region).catch(() => [])).filter((p) => p.price > 0);
  const [tracked, clips] = await Promise.all([
    readTracked(sql, region, ids).catch(() => new Map()),
    sql`SELECT count(*)::int AS n, max(views_per_day)::int AS top FROM trend_videos WHERE keyword = ${topic.topic} AND last_seen > now() - interval '14 days'`
      .then((r: any) => (r[0]?.n ? { count: r[0].n, topViewsPerDay: r[0].top } : null), () => null),
  ]);
  const listings: FactListing[] = await Promise.all(
    chosen.map(async (p) => {
      const r = await fetchProductReviews(p.id, region, { pageSize: 20, timeoutMs: 6000 }).catch(() => null);
      const readings = tracked.get(p.id) || [];
      const prices = readings.map((x: any) => x.price).filter((x: any) => x > 0);
      return {
        id: p.id,
        title: p.originalTitle || p.title,
        price: p.price,
        currency: p.currency,
        volume: p.volume,
        shopName: p.shopName,
        rating: p.rating,
        tracked: prices.length >= 3 ? { days: prices.length, lowest: Math.min(...prices), highest: Math.max(...prices), perDay: salesFrom(readings).perDay } : null,
        reviews: r
          ? {
              ratingCount: r.ratingCount,
              avgStars: Math.round(r.averageStars * 10) / 10,
              histogram: [r.histogram[1], r.histogram[2], r.histogram[3], r.histogram[4], r.histogram[5]] as [number, number, number, number, number],
              sample: r.reviews.filter((x) => x.text.trim()).map((x) => ({ id: x.id, stars: x.stars, text: x.text })),
            }
          : null,
      };
    })
  );
  const geo = Object.keys(GEO_REGION).find((g) => GEO_REGION[g] === region) || '';
  return {
    topic: topic.topic,
    region,
    lang,
    measuredOn: new Date().toISOString().slice(0, 10),
    search: topic.search ? { growth: topic.search.growth, startedOn: topic.search.startedOn, country: geo } : null,
    sales: topic.sales.products ? { perDayNow: topic.sales.perDayNow, perDayBefore: topic.sales.perDayBefore, products: topic.sales.products } : null,
    clips,
    listings: withoutTwins(listings).slice(0, MAX_LISTINGS),
    takenSlugs,
  };
}

/**
 * One call to the AI Gateway, trying each model in turn. The cron's own OIDC token authenticates it; an API key also works.
 * The free tier answers 5 requests a minute per model, and anthropic/* models returned nothing on it, so Gemini follows.
 */
export async function writeDraft(facts: ArticleFacts, gatewayToken?: string): Promise<string | null> {
  const key = gatewayToken || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!key) return null;
  const { system, user } = buildPrompt(facts);
  const models = [...new Set([process.env.TREND_ARTICLE_MODEL || DEFAULT_MODEL, 'google/gemini-2.5-flash', 'google/gemini-2.5-flash-lite'])];
  for (const model of models) {
    const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 8000,
        reasoning: { enabled: false },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(120_000),
    }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: String(e) } }) }) as any);
    const data: any = await res.json().catch(() => null);
    const text = String(data?.choices?.[0]?.message?.content || '');
    if (res.ok && text) return text;
    console.warn('[trend-engine] model call failed', model, res.status, String(data?.error?.message || '').slice(0, 200));
  }
  return null;
}

/** Off only when TREND_ARTICLES_AUTOPUBLISH is "0": then checked drafts wait for /api/admin/trend-articles. */
export const autopublish = () => process.env.TREND_ARTICLES_AUTOPUBLISH !== '0';

export interface EngineOutcome {
  region: string;
  topic: string;
  slug?: string;
  status: ArticleStatus | 'skipped';
  problems: string[];
  refresh?: boolean;
}

const takenSlugs = async (sql: any, except?: string) =>
  [...blogPosts.map((p) => p.slug), ...(await listArticles(sql).catch(() => [])).filter((a) => a.slug !== except).map((a) => a.slug)];

/** A topic can carry a comparison: a product type, seen rising in search or across two or more listings. */
export const worthWriting = (t: RadarTopic) =>
  t.action === 'write' && !deviceOnly(t.topic) && looksLikeProduct(t.topic, new Set()) && ((t.search?.growth ?? 0) >= RISING || t.sales.products >= 2);

/** The best unwritten topics in each region, best score first. */
async function nextTopics(sql: any, perRegion = 1): Promise<RadarTopic[]> {
  const ranked: RadarTopic[] = [];
  for (const region of ENGINE_REGIONS) {
    const used = await usedTopics(sql, region).catch(() => new Set<string>());
    ranked.push(...(await radarFor(sql, region)).filter((t) => worthWriting(t) && !used.has(t.topic)).slice(0, perRegion));
  }
  return ranked.sort((a, b) => b.score - a.score);
}

/** The published guide most in need of fresh numbers: past REFRESH_DAYS, most clicked first. Or the one named by `slug`. */
async function nextRefresh(sql: any, slug?: string): Promise<{ topic: RadarTopic; slug: string } | null> {
  const clicks = await articleClicks(sql);
  const next = (await listArticles(sql))
    .filter((a) => a.status === 'published' && (slug ? a.slug === slug : Date.now() - new Date(a.refreshedAt || a.publishedAt || a.createdAt).getTime() > REFRESH_DAYS * 86400000))
    .sort((a, b) => (clicks.get(`${b.region}/${b.slug}`) ?? 0) - (clicks.get(`${a.region}/${a.slug}`) ?? 0))[0];
  if (!next) return null;
  const found = (await radarFor(sql, next.region, 200)).find((t) => t.topic === next.topic);
  return {
    slug: next.slug,
    topic: found ?? {
      topic: next.topic, region: next.region, score: 0, action: 'refresh', coveredBy: null, search: null,
      sales: { products: 0, perDayNow: 0, perDayBefore: 0, topProductId: null }, buyers: { clicks: 0, orders: 0, boost: 1 }, why: [],
    },
  };
}

/** New guides a day, whoever writes them. */
export const MAX_GUIDES_PER_DAY = 2;
const publishedSince = async (sql: any, days: number) =>
  (await listArticles(sql)).filter((a) => a.publishedAt && Date.now() - Date.parse(a.publishedAt) < days * 86400000).length;

export interface DeskJob { topic: string; region: string; slug?: string; why: string[]; facts: ArticleFacts; system: string; user: string }

/** The next guide for the writing desk (desk/guides.mjs): the facts, and the instruction to write from them. Null when today's guides are done. */
export async function deskJob(sql: any, redo?: string): Promise<DeskJob | null> {
  const job = async (topic: RadarTopic, slug?: string): Promise<DeskJob | null> => {
    const facts = await gatherFacts(sql, topic, await takenSlugs(sql, slug));
    return facts.listings.length < 3 ? null : { topic: topic.topic, region: topic.region, slug, why: topic.why, facts, ...buildPrompt(facts) };
  };
  if (!redo && (await publishedSince(sql, 0.9)) < MAX_GUIDES_PER_DAY) {
    for (const topic of (await nextTopics(sql, 3)).slice(0, 6)) {
      const j = await job(topic);
      if (j) return j;
    }
  }
  const due = await nextRefresh(sql, redo);
  return due && job(due.topic, due.slug);
}

/**
 * Checks a draft from the desk with the same gate as our own writer, and publishes it when it passes.
 * `last` stores a failed draft as turned down, so the next run moves on to another topic.
 */
export async function deskDraft(sql: any, input: { topic: string; facts: ArticleFacts; draft: ArticleDraft; slug?: string; last?: boolean; dry?: boolean }): Promise<{ status: string; url?: string; problems: string[] }> {
  const facts = { ...input.facts, takenSlugs: await takenSlugs(sql, input.slug) };
  const draft = { ...input.draft, ...(input.slug ? { slug: input.slug } : {}) };
  const gate = checkDraft(draft, facts);
  const row = { slug: draft.slug, region: facts.region, topic: input.topic, post: toBlogPost(draft, facts, facts.measuredOn), facts, problems: gate.problems, refresh: !!input.slug };
  if (!gate.ok) {
    if (input.last && !input.dry) {
      if (input.slug) await markTried(sql, input.slug, facts.region);
      else await saveArticle(sql, { ...row, slug: `desk-${Date.now()}`, status: 'rejected' });
    }
    return { status: 'rejected', problems: gate.problems };
  }
  const status: ArticleStatus = autopublish() ? 'published' : 'draft';
  if (input.dry) return { status: 'passes', problems: [] };
  await saveArticle(sql, { ...row, status });
  const url = `${SITE_URL}/${facts.region}/blog/${draft.slug}`;
  if (status === 'published') await announce(sql, [url]);
  return { status, url, problems: [] };
}

/** Draft, check and store one guide. A failed check is kept as `rejected` with its reasons, so the next run picks another topic. */
export async function draftOne(sql: any, topic: RadarTopic, opts: { gatewayToken?: string; dry?: boolean; slug?: string } = {}): Promise<EngineOutcome> {
  const taken = await takenSlugs(sql, opts.slug);
  const facts = await gatherFacts(sql, topic, taken);
  if (currentSweep()?.stopped) return { region: topic.region, topic: topic.topic, status: 'skipped', problems: ['AliExpress calls stopped'] };
  if (facts.listings.length < 3) {
    if (!opts.dry && !opts.slug) await saveArticle(sql, { slug: `skip-${Date.now()}`, region: topic.region, topic: topic.topic, status: 'rejected', post: {} as any, facts, problems: ['fewer than 3 listings worth comparing'] });
    return { region: topic.region, topic: topic.topic, status: 'rejected', problems: ['fewer than 3 listings worth comparing'] };
  }
  const reply = await writeDraft(facts, opts.gatewayToken);
  if (reply === null) return { region: topic.region, topic: topic.topic, status: 'skipped', problems: ['no model available'] };
  const draft = parseDraft(reply);
  if (!draft) return { region: topic.region, topic: topic.topic, status: 'skipped', problems: ['model reply was not JSON'] };
  if (opts.slug) draft.slug = opts.slug;
  const gate = checkDraft(draft, facts);
  const status: ArticleStatus = !gate.ok ? 'rejected' : autopublish() ? 'published' : 'draft';
  const post = toBlogPost(draft, facts, facts.measuredOn);
  if (!opts.dry) {
    // A refresh that fails the check leaves the published guide as it was.
    if (opts.slug && !gate.ok) await markTried(sql, opts.slug, topic.region);
    else {
      await saveArticle(sql, { slug: draft.slug, region: topic.region, topic: topic.topic, status: opts.slug ? 'published' : status, post, facts, problems: gate.problems, refresh: !!opts.slug });
    }
  }
  return { region: topic.region, topic: topic.topic, slug: draft.slug, status, problems: gate.problems, refresh: !!opts.slug };
}

/**
 * One run: up to `maxNew` new guides across regions, best-scoring topic first,
 * then refresh the stalest published guide, most-clicked first.
 */
export async function runEngine(sql: any, opts: { gatewayToken?: string; dry?: boolean; maxNew?: number; deadline: number }): Promise<EngineOutcome[]> {
  const out: EngineOutcome[] = [];
  // The writing desk comes first: this writer steps in only when nothing has been published for three days.
  const maxNew = (await publishedSince(sql, 3)) ? 0 : opts.maxNew ?? 2;
  for (const topic of maxNew ? (await nextTopics(sql)).slice(0, maxNew) : []) {
    if (Date.now() > opts.deadline) break;
    out.push(await draftOne(sql, topic, opts));
  }
  const due = Date.now() < opts.deadline ? await nextRefresh(sql) : null;
  if (due) out.push(await draftOne(sql, due.topic, { ...opts, slug: due.slug }));
  return out;
}
