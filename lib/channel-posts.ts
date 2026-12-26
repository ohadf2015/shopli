import { generatePromotionLinks, getOffers, type SearchProduct } from './aliexpress';
import { getCleanTitles } from './clean-titles';
import { confirmDrops, rankDrops, readDropCandidates } from './channel-drops';
import { getHebrewTitles } from './hebrew-titles';
import { OFFERS_PER_CALL } from './join-lookups';
import { channelPicks, readPickCandidates } from './picks';
import { getRegion } from './regions';
import { getProductReviews } from './review-store';
import { MIN_READINGS } from './verdict';
import { buildDropPost, buildPickPost, buildQuietDayPost, type PickPost } from './telegram';

export interface ChannelPost {
  productId: string;
  post: PickPost;
}

/** Further from its usual price than this and a product is not "at its usual price". */
const USUAL_BAND = 1.02;
/** Fewer orders a day than this is not "ordered a lot". */
const POPULAR_MIN_PER_DAY = 30;

const none = () => new Map<string, string>();

async function offersNow(ids: string[], region: string): Promise<Map<string, SearchProduct>> {
  const found = ids.length ? await getOffers(ids, region) : [];
  // Without prices from now there is nothing true to post, and that is a failed run, not a quiet day.
  if (!found) throw new Error('AliExpress gave no prices');
  return new Map(found.filter((p) => p.price > 0).map((p) => [p.id, p]));
}

/**
 * The Israeli channel: up to `count` price drops that still hold at the price quoted now, or, on a day without
 * one, a single popular product at its usual price.
 */
export async function israelPosts(sent: Set<string>, count: number, today = new Date().toISOString().slice(0, 10)): Promise<ChannelPost[]> {
  const ranked = rankDrops(await readDropCandidates('il'), sent, today).slice(0, OFFERS_PER_CALL);
  const offers = await offersNow(ranked.map((d) => d.productId), 'il');
  const drops = confirmDrops(ranked, new Map([...offers].map(([id, p]) => [id, p.price])), today).slice(0, count);
  if (drops.length) {
    const ids = drops.map((d) => d.productId);
    const [links, titles] = await Promise.all([generatePromotionLinks(ids).catch(none), getHebrewTitles(ids).catch(none)]);
    return drops.map((d) => ({
      productId: d.productId,
      post: buildDropPost(d, { buyLink: links.get(d.productId), title: titles.get(d.productId), promo: offers.get(d.productId)?.promoCode }),
    }));
  }

  const yesterday = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10);
  const popular = (await readPickCandidates('il'))
    .filter((p) => !sent.has(p.productId) && p.recentPerDay >= POPULAR_MIN_PER_DAY && p.asOf >= yesterday && (p.priceSeries?.length ?? 0) >= MIN_READINGS)
    .sort((a, b) => b.recentPerDay - a.recentPerDay || a.productId.localeCompare(b.productId))
    .slice(0, OFFERS_PER_CALL);
  const quotes = await offersNow(popular.map((p) => p.productId), 'il');
  for (const p of popular) {
    const price = quotes.get(p.productId)?.price;
    if (!price || !p.priceMedian || Math.max(price, p.priceMedian) / Math.min(price, p.priceMedian) > USUAL_BAND) continue;
    const [links, titles] = await Promise.all([generatePromotionLinks([p.productId]).catch(none), getHebrewTitles([p.productId]).catch(none)]);
    return [{ productId: p.productId, post: buildQuietDayPost({ ...p, price }, { buyLink: links.get(p.productId), title: titles.get(p.productId) }) }];
  }
  return [];
}

/** Every other channel: the region's ranked picks. */
export async function pickPosts(region: string, sent: Set<string>, count: number): Promise<ChannelPost[]> {
  const picks = channelPicks(await readPickCandidates(region), sent, count);
  const ids = picks.map((p) => p.productId);
  if (!ids.length) return [];
  const config = getRegion(region);
  const [links, titles, reviews] = await Promise.all([
    generatePromotionLinks(ids).catch(none),
    getCleanTitles(config.lang, picks),
    Promise.all(ids.map((id) => getProductReviews(id, region, { timeoutMs: 3000 }).catch(() => null))),
  ]);
  return picks.map((p, i) => ({
    productId: p.productId,
    post: buildPickPost(region, p, {
      currencySymbol: config.currencySymbol,
      ratings: reviews[i] ? { stars: reviews[i]!.averageStars, count: reviews[i]!.ratingCount } : null,
      buyLink: links.get(p.productId),
      title: titles.get(p.productId),
    }),
  }));
}

export const channelPosts = (region: string, sent: Set<string>, count: number): Promise<ChannelPost[]> =>
  region === 'il' ? israelPosts(sent, count) : pickPosts(region, sent, count);
