/**
 * Live lookups behind a trend page: the listings that name the topic, their
 * buyer reviews and our own daily readings of them. Server only.
 */
import { getProductsByIds, searchAliExpress, type SearchProduct } from './aliexpress';
import { passesFeaturedGate } from './quality';
import { fetchProductReviews, type ProductReviews } from './reviews';
import { getRegion } from './regions';
import { chooseListings } from './trend-article';
import { pickTop } from './trend-pick';
import { keepTopicProducts } from './topic-check';
import { dropPartPrices, MATCH_VERSION, topicRule } from './topic-match';
import { readTracked } from './trend-page-store';
import { watchProduct } from './trend-velocity';
import { LANGUAGE_NAME } from './trend-page-copy';
import {
  MAX_LISTINGS,
  localNameOk,
  ordersPerDay,
  salesFrom,
  titleCase,
  trendSlug,
  type TrendListing,
  type TrendPageBody,
  type TrendReview,
  type TrendSource,
} from './trend-page';

const QUOTE_MIN = 15;
const QUOTE_MAX = 220;

/** One buyer's words each way, copied as written, and up to four buyer photos. */
export function reviewDigest(r: ProductReviews | null): TrendReview | null {
  if (!r || !r.ratingCount) return null;
  const quotable = (x: { text: string }) => x.text.length >= QUOTE_MIN && x.text.length <= QUOTE_MAX;
  const praise = r.reviews.find((x) => x.stars >= 4 && quotable(x));
  const complaint = r.reviews.find((x) => x.stars <= 3 && quotable(x));
  return {
    averageStars: r.averageStars,
    ratingCount: r.ratingCount,
    writtenCount: r.writtenCount,
    histogram: r.histogram,
    praise: praise ? praise.text : null,
    complaint: complaint ? complaint.text : null,
    photos: r.reviews.flatMap((x) => x.photos).slice(0, 4),
  };
}

/**
 * The product type in the page language. English pages use the topic itself;
 * others ask the model on the AI Gateway for the shopper's word, and keep it
 * only when it passes localNameOk. No key, or a bad answer, leaves the page held.
 */
export const NAME_MODEL = 'google/gemini-2.5-flash';
/** The gateway's free tier allows 5 requests a minute per model, so a busy run moves on to the next one. */
export const NAME_MODELS = [NAME_MODEL, 'google/gemini-2.5-flash-lite', 'openai/gpt-4.1-mini'];

export async function localName(topic: string, lang: string, gatewayToken?: string, known?: string): Promise<string> {
  if (lang === 'en') return titleCase(topic);
  if (known && localNameOk(known, lang)) return known;
  const key = gatewayToken || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!key) return '';
  for (const model of NAME_MODELS) {
    try {
      const res = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 30,
          reasoning: { enabled: false },
          messages: [
            {
              role: 'system',
              content: `You name product types for an online shop. Reply with the ${LANGUAGE_NAME[lang] || 'English'} words a shopper would type for the product type you are given, one to four words, written entirely in that language's script, with no brand names or quotes; keep the hyphens and apostrophes the language needs (like "Akku-Staubgebläse" or "souffleur d'air") and no other punctuation.`,
            },
            { role: 'user', content: topic },
          ],
        }),
        signal: AbortSignal.timeout(12_000),
      });
      const data: any = await res.json().catch(() => null);
      const name = String(data?.choices?.[0]?.message?.content || '').trim().replace(/^["'«“]+|["'»”.]+$/g, '');
      if (localNameOk(name, lang)) return name.charAt(0).toUpperCase() + name.slice(1);
      console.warn('[trend-pages] no local name', model, lang, topic, res.status, JSON.stringify(name || data?.error?.message || '').slice(0, 160));
    } catch (e) {
      console.warn('[trend-pages] local name call failed', model, lang, topic, String(e).slice(0, 120));
    }
  }
  return '';
}

/**
 * Listings that are the topic's product, by their English titles (they name a product the same way everywhere), then priced
 * and titled for the region. A topic's own words alone can bring only accessories, so its rule may name two more searches.
 * Throws when AliExpress or the listing check gave no answer: read as "no listings", one refused call would empty a page.
 */
export async function topicListings(topic: string, region: string, gatewayToken?: string): Promise<SearchProduct[]> {
  const searches = [topic, ...(topicRule(trendSlug(topic))?.searches ?? [])];
  const answers = await Promise.all(searches.map((q) => searchAliExpress(q, region, 40, 'EN', { throwOnFailure: true })));
  const found = [...new Map(answers.flat().map((p) => [p.id, p])).values()].filter(passesFeaturedGate);
  const chosen = chooseListings(await keepTopicProducts(found, topic, region, gatewayToken), MAX_LISTINGS);
  if (!chosen.length) return [];
  const local = await getProductsByIds(chosen.map((p) => p.id), region, { throwOnFailure: true, atMost: MAX_LISTINGS });
  const byId = new Map(local.map((p) => [p.id, p]));
  return dropPartPrices(chosen.map((p) => byId.get(p.id)).filter((p): p is SearchProduct => !!p && p.price > 0));
}

export async function buildTrendBody(
  sql: any,
  input: { topic: string; region: string; source: TrendSource; gatewayToken?: string; knownName?: string; dry?: boolean }
): Promise<TrendPageBody> {
  const { topic, region, source } = input;
  const lang = getRegion(region).lang;
  const [products, name] = await Promise.all([
    topicListings(topic, region, input.gatewayToken),
    localName(topic, lang, input.gatewayToken, input.knownName),
  ]);
  const ids = products.map((p) => p.id);
  if (!input.dry) for (const p of products) await watchProduct(region, { id: p.id, volume: p.volume, price: p.price }, 'id').catch(() => false);
  const [reviews, tracked] = await Promise.all([
    Promise.all(products.map((p) => fetchProductReviews(p.id, region, { pageSize: 20, timeoutMs: 6000 }).catch(() => null))),
    readTracked(sql, region, ids).catch(() => new Map()),
  ]);

  const listings: TrendListing[] = products.map((p, i) => {
    const readings = tracked.get(p.id) || [];
    return {
      id: p.id,
      title: p.title,
      price: p.price,
      currency: p.currency,
      imageUrl: p.imageUrl,
      affiliateLink: p.affiliateLink,
      volume: p.volume,
      rating: p.rating,
      ...(p.videoUrl ? { videoUrl: p.videoUrl } : {}),
      ...salesFrom(readings.slice(-15)),
      reviews: reviewDigest(reviews[i]),
    };
  });

  const top = pickTop(listings.map((l) => ({ ...l, reviews: l.reviews })));
  const topReadings = top ? tracked.get(top.id) || [] : [];
  return {
    topic,
    name,
    region,
    listings: top ? [top, ...listings.filter((l) => l.id !== top.id)] : listings,
    topPickId: top ? top.id : null,
    priceHistory: topReadings.filter((r: { price: number | null }) => r.price != null && r.price > 0).map((r: { day: string; price: number }) => ({ day: r.day, price: r.price })),
    ordersPerDay: ordersPerDay(topReadings),
    checkedAt: new Date().toISOString(),
    source,
    match: MATCH_VERSION,
  };
}
