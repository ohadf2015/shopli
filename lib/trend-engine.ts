/**
 * The daily loop that turns the trend radar into published guides:
 * rank topics, read live listings and buyer reviews for the top one, have the
 * model draft a guide from those facts only, check the draft, and publish it
 * when it passes. Published guides are re-measured and redrafted after
 * REFRESH_DAYS, and the ones whose readers click out most go first.
 */
import { searchAliExpress } from './aliexpress';
import { blogPosts } from './blog';
import { passesFeaturedGate } from './quality';
import { fetchProductReviews } from './reviews';
import { getRegion } from './regions';
import { SEEDS } from './trend-signals';
import { rankTopics, GEO_REGION, type Coverage, type RadarTopic } from './trend-radar';
import {
  allKeywords,
  articleClicks,
  ensureTrendTables,
  listArticles,
  markTried,
  readBuyers,
  readSales,
  readSearch,
  saveArticle,
  usedTopics,
  type ArticleStatus,
} from './trend-store';
import {
  buildPrompt,
  checkDraft,
  chooseListings,
  parseDraft,
  toBlogPost,
  type ArticleFacts,
  type FactListing,
} from './trend-article';

/** The model that writes. Any chat model on the Vercel AI Gateway works; set TREND_ARTICLE_MODEL to change it. */
export const DEFAULT_MODEL = 'anthropic/claude-sonnet-5.5';
export const REFRESH_DAYS = 30;
/** Regions with a Google Trends scan. The others share their language's English or local guides. */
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
    allKeywords(sql).catch(() => []),
    listArticles(sql, region).catch(() => []),
  ]);
  const coverage = [
    ...coverageList(),
    ...mine.filter((a) => a.status === 'published').map((a) => ({ path: `/blog/${a.slug}`, keywords: [a.topic], regions: [region] })),
  ];
  return rankTopics({ region, topics: [...new Set([...SEEDS, ...discovered])], search, sales, buyers, coverage, limit });
}

/** Live listings and their reviews for `topic`: the only facts the writer gets. */
export async function gatherFacts(topic: RadarTopic, takenSlugs: string[]): Promise<ArticleFacts> {
  const region = topic.region;
  const lang = getRegion(region).lang || 'en';
  const found = (await searchAliExpress(topic.topic, region, 20).catch(() => [])).filter(passesFeaturedGate);
  const chosen = chooseListings(found);
  const listings: FactListing[] = await Promise.all(
    chosen.map(async (p) => {
      const r = await fetchProductReviews(p.id, region, { pageSize: 20, timeoutMs: 6000 }).catch(() => null);
      return {
        id: p.id,
        title: p.originalTitle || p.title,
        price: p.price,
        currency: p.currency,
        volume: p.volume,
        shopName: p.shopName,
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
    listings,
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

/** Draft, check and store one guide. A failed check is kept as `rejected` with its reasons, so the next run picks another topic. */
export async function draftOne(sql: any, topic: RadarTopic, opts: { gatewayToken?: string; dry?: boolean; slug?: string } = {}): Promise<EngineOutcome> {
  const existing = await listArticles(sql).catch(() => []);
  const taken = [...blogPosts.map((p) => p.slug), ...existing.filter((a) => a.slug !== opts.slug).map((a) => a.slug)];
  const facts = await gatherFacts(topic, taken);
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
  const ranked: RadarTopic[] = [];
  for (const region of ENGINE_REGIONS) {
    const used = await usedTopics(sql, region).catch(() => new Set<string>());
    const top = (await radarFor(sql, region)).find((t) => t.action === 'write' && !used.has(t.topic));
    if (top) ranked.push(top);
  }
  ranked.sort((a, b) => b.score - a.score);
  for (const topic of ranked.slice(0, opts.maxNew ?? 2)) {
    if (Date.now() > opts.deadline) break;
    out.push(await draftOne(sql, topic, opts));
  }

  if (Date.now() < opts.deadline) {
    const clicks = await articleClicks(sql);
    const due = (await listArticles(sql))
      .filter((a) => a.status === 'published' && Date.now() - new Date(a.refreshedAt || a.publishedAt || a.createdAt).getTime() > REFRESH_DAYS * 86400000)
      .sort((a, b) => (clicks.get(`${b.region}/${b.slug}`) ?? 0) - (clicks.get(`${a.region}/${a.slug}`) ?? 0));
    const next = due[0];
    if (next) {
      const topic = (await radarFor(sql, next.region, 200)).find((t) => t.topic === next.topic);
      const stub: RadarTopic = topic ?? {
        topic: next.topic, region: next.region, score: 0, action: 'refresh', coveredBy: null, search: null,
        sales: { products: 0, perDayNow: 0, perDayBefore: 0, topProductId: null }, buyers: { clicks: 0, orders: 0, boost: 1 }, why: [],
      };
      out.push(await draftOne(sql, stub, { ...opts, slug: next.slug }));
    }
  }
  return out;
}
