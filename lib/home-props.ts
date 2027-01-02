import { waitUntil } from '@vercel/functions';
import { getRegion, localCurrency, type RegionCode } from './regions';
import { getFeaturedCollections } from './collections';
import { moodBoardLinks } from './moodboards';
import { getBlogPostsForRegion } from './blog';
import { getPicks, DROP_MIN_PCT, type Pick } from './picks';
import { getLearned } from './discovery-learn';
import { getReviewsBatch } from './review-store';
import { getProductsByIds } from './aliexpress';
import type { HomeCard, HomePageProps, SeasonalGuide } from './home-markdown';
import { feedCopy } from './feed-copy';

const PRICE_LOOKUP_MS = 2500;

function toCard(p: Pick, lang: string, sym: string, reviews: Record<string, any>): HomeCard {
  const t = feedCopy(lang);
  const locale = lang === 'he' ? 'he-IL' : lang;
  const nf = (n: number) => Math.round(n).toLocaleString(locale);
  const drop = p.reason === 'price_drop' && p.dropPct > 0;
  const was = p.wasPrice ?? p.priceMedian;
  const usual = (was ?? p.price).toFixed(2);
  const why = drop ? t.usually(`${sym}${usual}`) : t.soldDay(nf(p.recentPerDay), Math.round(p.recentPerDay));
  const badge = drop
    ? `−${p.dropPct}%`
    : p.reason === 'surging'
      ? '' // no stamp: "N× more orders" never said what it was measured against
      : t.bestSeller;
  return {
    productId: p.productId,
    title: p.title,
    imageUrl: p.imageUrl || '',
    ...(p.videoUrl ? { videoUrl: p.videoUrl } : {}),
    price: p.price,
    why,
    badge,
    tone: drop ? 'drop' : 'hot',
    stars: reviews[p.productId]?.averageStars ?? (p.rating || 0) / 20,
    category: p.category,
    ...(drop && was ? { usual: was } : {}),
    ...(drop && (p.priceSeries?.length ?? 0) >= 3 ? { series: p.priceSeries!.map((n) => Math.round(n * 100) / 100) } : {}),
  };
}

/**
 * A drop card's badge was worked out from the snapshot price, but the card shows
 * the live price from the product lookup. Measure the badge again against the
 * price the shopper sees, and drop the card when that price is no longer a real
 * drop, so the home page never shows "−10%" beside a price above its usual one.
 */
export function honestDrop(card: HomeCard): HomeCard | null {
  if (card.tone !== 'drop' || !card.usual || card.usual <= 0) return card;
  const pct = Math.round((1 - card.price / card.usual) * 100);
  if (pct < DROP_MIN_PCT) return null;
  const badge = `−${pct}%`;
  return badge === card.badge ? card : { ...card, badge };
}

// Cards link to /product/<id>, which prices from the by-id call; the snapshot
// price can differ by cents, so a card whose lookup misses the deadline is dropped
// rather than shown at a price its product page may contradict.
const MIN_VERIFIED_CARDS = 4;

export async function pricedLikeProductPage(
  region: RegionCode,
  cards: HomeCard[],
  lookup: (id: string, region: RegionCode) => Promise<number | undefined> = (id, r) =>
    getProductsByIds([id], r, { offerOnly: true, asOnPage: true }).then((res) => res.find((f) => String(f.id) === id)?.price),
  deadlineMs = PRICE_LOOKUP_MS
): Promise<{ cards: HomeCard[]; verified: boolean[]; checked: boolean }> {
  const prices: (number | undefined)[] = cards.map(() => undefined);
  const lookups = cards.map((c, i) =>
    lookup(c.productId, region)
      .then((price) => { prices[i] = price; })
      .catch(() => undefined)
  );
  const all = Promise.all(lookups);
  // Lookups past the deadline still finish and store their answer, so the next render finds it.
  waitUntil(all);
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([all, new Promise((resolve) => { timer = setTimeout(resolve, deadlineMs); })]);
  clearTimeout(timer);
  const verified = prices.map((n) => typeof n === 'number' && n > 0);
  return {
    cards: cards.map((c, i) => (verified[i] ? { ...c, price: prices[i] as number } : c)),
    verified,
    checked: verified.filter(Boolean).length >= MIN_VERIFIED_CARDS,
  };
}

const GUIDE_MAX_AGE_DAYS = 60;

export const seasonOpen = (p: { seasonEnds?: string }, now: Date) =>
  !p.seasonEnds || Date.parse(p.seasonEnds) + 86400000 > now.getTime();

export function seasonalGuides(region: RegionCode, lang: string, now = new Date()): SeasonalGuide[] {
  const cutoff = now.getTime() - GUIDE_MAX_AGE_DAYS * 86400000;
  return getBlogPostsForRegion(region)
    .filter((p) => p.category === 'seasonal')
    .filter((p) => (p.seasonEnds ? Date.parse(p.publishDate) <= now.getTime() && seasonOpen(p, now) : Date.parse(p.publishDate) >= cutoff))
    .filter((p) => p.heroImage && p.title[lang])
    .slice(0, 3)
    .map((p) => ({
      slug: p.slug,
      title: localCurrency(p.title[lang] || p.title.en, region),
      image: p.heroImage?.src ?? null,
    }));
}

export async function loadHomeProps(region: RegionCode): Promise<HomePageProps> {
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';
  const lang = config.lang || 'en';

  const learned = getLearned(region);
  const [dropPicks, allPicks] = await Promise.all([
    getPicks(region, { limit: 8, reason: 'price_drop', learned }).catch(() => [] as Pick[]),
    getPicks(region, { limit: 16, learned }).catch(() => [] as Pick[]),
  ]);
  const dropIds = new Set(dropPicks.map((p) => p.productId));
  const sellerPicks = allPicks.filter((p) => !dropIds.has(p.productId)).slice(0, 8);
  const ids = [...dropPicks, ...sellerPicks].map((p) => p.productId);
  const reviews: Record<string, any> = ids.length ? await getReviewsBatch(region, ids).catch(() => ({})) : {};

  const sym = config.currencySymbol;
  const snapshot = [...dropPicks, ...sellerPicks].map((p) => toCard(p, lang, sym, reviews));
  const priced = await pricedLikeProductPage(region, snapshot);
  const { checked } = priced;
  const keep = (from: number, to: number) =>
    priced.cards.slice(from, to).filter((_, i) => !checked || priced.verified[from + i]);
  const drops = keep(0, dropPicks.length)
    .map(honestDrop)
    .filter((c): c is HomeCard => c !== null);
  const sellers = keep(dropPicks.length, priced.cards.length);
  const chips = getFeaturedCollections(region, 10).map((c) => ({
    slug: c.slug,
    name: localCurrency(c.name?.[lang] || c.name?.en || c.slug, region),
  }));
  const asOf = [...dropPicks, ...sellerPicks].map((p) => p.asOf).sort().pop() ?? '';
  const moodLinks = moodBoardLinks(lang, 4);
  const guides = seasonalGuides(region, lang);
  return { region, config, rtl, drops, sellers, chips, moodLinks, guides, asOf, pricesChecked: checked };
}
