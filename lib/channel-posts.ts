import { generatePromotionLinks, getOffers, type SearchProduct } from './aliexpress';
import { getCleanTitles } from './clean-titles';
import { confirmDrops, rankDrops, readDropCandidates } from './channel-drops';
import { getHebrewTitles, wrongHebrewName } from './hebrew-titles';
import { OFFERS_PER_CALL } from './join-lookups';
import { LIST_MAX } from './channel-card';
import { estimateLandedCost } from './landed-cost';
import { buildPriceOptions, channelPicks, dedupePicks, readPickCandidates, type Pick } from './picks';
import { getRegion } from './regions';
import { getProductReviews } from './review-store';
import { buildDropPost, buildGuessPost, buildJumpPost, buildListPost, buildPickPost, buildTrendPost, buildVersusPost, type PickPost } from './telegram';
import { liveTrendPages } from './trend-page-store';
import { USUAL_MIN_DAYS } from './verdict';

export interface ChannelPost {
  post: PickPost;
  /** What the channel's log keeps, so the same thing does not come back within two weeks. */
  marks: string[];
}

/** The daily extra post of the Israeli channel. */
export type ExtraKind = 'guess' | 'versus' | 'jump' | 'list' | 'trend';
/** One kind a day, Sunday first. A kind with nothing to show that day gives way to the next ones. */
const WEEK: ExtraKind[] = ['guess', 'jump', 'versus', 'trend', 'list', 'guess', 'versus'];
const KINDS: ExtraKind[] = ['jump', 'guess', 'versus', 'list', 'trend'];

/** More than this over its usual price and a product is not worth sending people to. */
const USUAL_BAND = 1.02;
/** Fewer orders a day than this is not "ordered a lot". */
const POPULAR_MIN_PER_DAY = 30;
/** Orders a day against the usual that count as a jump. */
const JUMP_MIN = 3;
/** Prices this far apart make a fair question: closer is a coin toss, further is no question. */
const VERSUS_RATIO = [1.2, 2.5];
const LIST_PRICES = [10, 20, 30, 50];
/** A trend page older than this is no longer news. */
const TREND_MAX_DAYS = 30;
/** Words the public channel does not carry, whatever the product turns out to be. */
const NOT_HERE = /כוסיות|סקס|ארוטי|ויברטור|דילדו|אינטימי/;

const none = () => new Map<string, string>();

async function offersNow(ids: string[], region: string): Promise<Map<string, SearchProduct>> {
  const found = ids.length ? await getOffers(ids, region) : [];
  // Without prices from now there is nothing true to post, and that is a failed run, not a quiet day.
  if (!found) throw new Error('AliExpress gave no prices');
  return new Map(found.filter((p) => p.price > 0).map((p) => [p.id, p]));
}

/** Leaves out what its Hebrew name misnames, going by the seller's English title. Without an answer the names stand. */
async function wellNamed<T extends { productId: string; title: string }>(items: T[]): Promise<T[]> {
  const found = items.length ? await getOffers(items.map((i) => i.productId), 'us').catch(() => null) : null;
  const english = new Map<string, string>((found ?? []).map((p) => [p.id, p.title]));
  return items.filter((i) => !NOT_HERE.test(i.title) && !wrongHebrewName(i.title, english.get(i.productId)));
}

const daysBefore = (day: string, n: number) => new Date(Date.parse(day) - n * 86_400_000).toISOString().slice(0, 10);
const dutyFree = (p: { price: number; currency: string }) => estimateLandedCost(p)?.dutyFree === true;

/** Popular products with enough of a price record to say that today's price is not a raised one, most ordered first. */
export function popularPicks(picks: Pick[], today: string): Pick[] {
  return picks
    .filter((p) => p.recentPerDay >= POPULAR_MIN_PER_DAY && p.asOf >= daysBefore(today, 1) && p.priceMedian
      && (p.priceSeries?.length ?? 0) >= USUAL_MIN_DAYS && dutyFree(p))
    .sort((a, b) => b.recentPerDay - a.recentPerDay || a.productId.localeCompare(b.productId));
}

/** The first two in the list whose prices make a fair question. Which side the dearer one is on varies. */
export function versusPair(items: Pick[]): [Pick, Pick] | null {
  for (let j = 1; j < items.length; j++) {
    for (let i = 0; i < j; i++) {
      const [a, b] = [items[i], items[j]];
      const ratio = Math.max(a.price, b.price) / Math.min(a.price, b.price);
      if (ratio >= VERSUS_RATIO[0] && ratio <= VERSUS_RATIO[1] && a.category !== b.category) {
        return Number(a.productId.slice(-1)) % 2 ? [b, a] : [a, b];
      }
    }
  }
  return null;
}

async function extraOfKind(kind: ExtraKind, picks: Pick[], sent: Set<string>, today: string): Promise<ChannelPost | null> {
  // Prices are the ones quoted now; a product that is dearer than usual this morning is left out.
  const pricedNow = async (list: Pick[]) => {
    const quotes = await offersNow(list.slice(0, OFFERS_PER_CALL).map((p) => p.productId), 'il');
    return wellNamed(list.flatMap((p) => {
      const price = quotes.get(p.productId)?.price;
      return price && price <= p.priceMedian! * USUAL_BAND ? [{ ...p, price }] : [];
    }));
  };
  const buyLink = async (p: Pick) => (await generatePromotionLinks([p.productId]).catch(none)).get(p.productId);
  const unseen = (p: Pick) => !sent.has(`extra:${p.productId}`);
  const popular = popularPicks(picks, today);
  const jumps = (p: Pick) => p.perDay >= 1 && p.recentPerDay >= p.perDay * JUMP_MIN;
  // The price of earphones is a better question than the price of a ₪5 cream.
  const dearestFirst = popular.filter((p) => unseen(p) && !jumps(p)).sort((a, b) => b.price - a.price);

  if (kind === 'trend') {
    for (const page of await liveTrendPages('il')) {
      if (sent.has(`trend:${page.slug}`) || !page.liveOn || page.liveOn < daysBefore(today, TREND_MAX_DAYS)) continue;
      const listings = page.body.listings.filter((l) => l.imageUrl).slice(0, LIST_MAX);
      const quotes = await offersNow(listings.map((l) => l.id), 'il');
      const items = await wellNamed(listings.flatMap((l) => {
        const price = quotes.get(l.id)?.price;
        return price ? [{ productId: l.id, title: l.title, imageUrl: l.imageUrl, price }] : [];
      }));
      if (items.length >= 3) return { post: buildTrendPost(page.body.name, page.slug, items), marks: [`trend:${page.slug}`] };
    }
    return null;
  }
  if (kind === 'list') {
    const items = dedupePicks(await pricedNow(popular.filter((p) => !sent.has(`list:${p.productId}`))), { maxPerCategory: 1 });
    for (const under of LIST_PRICES) {
      const cheap = items.filter((p) => p.price <= under).slice(0, LIST_MAX);
      if (cheap.length === LIST_MAX) return { post: buildListPost(cheap, under), marks: cheap.map((p) => `list:${p.productId}`) };
    }
    return null;
  }
  if (kind === 'versus') {
    const pair = versusPair(await pricedNow(dearestFirst));
    return pair && { post: buildVersusPost(pair), marks: pair.map((p) => `extra:${p.productId}`) };
  }
  if (kind === 'jump') {
    const jumped = popular
      .filter((p) => unseen(p) && jumps(p))
      .sort((a, b) => b.recentPerDay / b.perDay - a.recentPerDay / a.perDay);
    const [p] = await pricedNow(jumped);
    return p ? { post: buildJumpPost(p, { buyLink: await buyLink(p) }), marks: [`extra:${p.productId}`] } : null;
  }
  const [p] = await pricedNow(dearestFirst);
  return p ? { post: buildGuessPost(p, buildPriceOptions(p.price, p.productId), { buyLink: await buyLink(p) }), marks: [`extra:${p.productId}`] } : null;
}

/** The day's extra post: the weekday's kind, or the first other kind that has something to show. */
export async function israelExtra(sent: Set<string>, today: string): Promise<ChannelPost | null> {
  const picks = await readPickCandidates('il');
  const first = WEEK[new Date(`${today}T12:00:00Z`).getUTCDay()];
  for (const kind of [first, ...KINDS.filter((k) => k !== first)]) {
    const extra = await extraOfKind(kind, picks, sent, today);
    if (extra) return extra;
  }
  return null;
}

async function israelDrops(sent: Set<string>, count: number, today: string): Promise<ChannelPost[]> {
  const ranked = rankDrops(await readDropCandidates('il'), sent, today).slice(0, OFFERS_PER_CALL);
  const offers = await offersNow(ranked.map((d) => d.productId), 'il');
  const confirmed = confirmDrops(ranked, offers, today);
  if (!confirmed.length) return [];
  const titles = await getHebrewTitles(confirmed.map((d) => d.productId)).catch(none);
  const drops = (await wellNamed(confirmed.map((d) => ({ ...d, title: titles.get(d.productId) ?? d.title })))).slice(0, count);
  const links = await generatePromotionLinks(drops.map((d) => d.productId)).catch(none);
  return drops.map((d) => ({
    marks: [d.productId],
    post: buildDropPost(d, { buyLink: links.get(d.productId), promo: offers.get(d.productId)?.promoCode }),
  }));
}

/**
 * The Israeli channel: the price drops that still hold at the price quoted now, then the day's extra post, `count`
 * posts at most. The extra comes last because that is where a channel opens.
 */
export async function israelPosts(sent: Set<string>, count: number, today = new Date().toISOString().slice(0, 10)): Promise<ChannelPost[]> {
  const drops = await israelDrops(sent, count, today);
  const extra = await israelExtra(sent, today).catch((e) => {
    if (!drops.length) throw e;
    console.warn('telegram extra post not made', String(e).slice(0, 200));
    return null;
  });
  return extra ? [...drops.slice(0, count - 1), extra] : drops;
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
    marks: [p.productId],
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
