import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Pick } from '../lib/picks';
import { MIN_READINGS } from '../lib/verdict';
import { BESTSELLER_MIN_PER_DAY, DROP_MIN_PCT } from '../lib/picks';
import { REGIONS } from '../lib/regions';
import { feedCopy, FEED_LANGS } from '../lib/feed-copy';
import {
  FEED_CHIPS,
  FEED_FIRST,
  FEED_MAX_PER_CATEGORY,
  FEED_MIN_CHIP,
  FEED_NUMBERS,
  FEED_TOP_RATED_PCT,
  buildFeedPool,
  chipCounts,
  cutPool,
  isFeedChip,
  isRealDrop,
  lowestReadings,
  settleCard,
  toFeedCard,
  underLimit,
} from '../lib/feed';
import { clampBatch, formatAmount } from '../lib/feed-load';

const WORDS = ['lamp', 'cable', 'brush', 'mug', 'tripod', 'filter', 'charger', 'organizer', 'scale', 'pillow', 'sprayer', 'holder', 'sensor', 'mat', 'cutter', 'light', 'bottle', 'ruler', 'stand', 'bag', 'clip', 'fan', 'timer', 'pump', 'mirror', 'tray', 'hook', 'cover', 'wrench', 'lock'];
let n = 0;
function pick(over: Partial<Pick> = {}): Pick {
  n += 1;
  return {
    productId: String(1000 + n),
    perDay: 20,
    recentPerDay: 20,
    surge: 1,
    spanDays: 13,
    priceNow: 20,
    priceMedian: 20,
    dropPct: 0,
    asOf: '2026-12-08',
    priceSeries: [20, 20, 20, 20, 20, 20],
    title: `${WORDS[n % WORDS.length]} ${WORDS[(n * 7 + 3) % WORDS.length]} ${WORDS[(n * 13 + 5) % WORDS.length]} item${n}`,
    price: 20,
    currency: 'ILS',
    imageUrl: 'https://ae-pic-a1.aliexpress-media.com/kf/x.jpg',
    rating: 98,
    volume: 5000,
    category: `cat${n % 7}`,
    reason: 'bestseller',
    score: 50 - (n % 40),
    ...over,
  };
}

const drop = (over: Partial<Pick> = {}) =>
  pick({ reason: 'price_drop', dropPct: 20, priceMedian: 25, price: 20, priceSeries: [25, 25, 25, 25, 25, 20], ...over });

test('chip ids are a closed list, and anything else is not a chip', () => {
  assert.deepEqual(FEED_CHIPS, ['all', 'drops', 'fast', 'under', 'top']);
  assert.ok(isFeedChip('drops'));
  assert.ok(!isFeedChip('drop'));
  assert.ok(!isFeedChip(undefined));
  assert.ok(!isFeedChip(['all']));
});

test('the budget is ten dollars in the region currency', () => {
  assert.equal(underLimit('USD'), 10);
  assert.equal(underLimit('EUR'), 10);
  assert.equal(underLimit('GBP'), 10);
  assert.equal(underLimit('ILS', 3.3), 33);
  // Rounded down: a product over ten dollars never makes the list.
  assert.equal(underLimit('ILS', 3.349), 33);
  for (const cfg of Object.values(REGIONS)) assert.ok(underLimit(cfg.currency) >= 10);
});

test('the budget prints in each region currency', () => {
  assert.match(formatAmount(10, 'us'), /\$10/);
  assert.match(formatAmount(10, 'uk'), /£10/);
  assert.match(formatAmount(10, 'fr'), /10\s?€/);
  assert.match(formatAmount(33, 'il'), /33/);
  assert.match(formatAmount(10, 'eu'), /€/);
});

test('batches are 12 to 24 cards', () => {
  assert.equal(clampBatch(1), 12);
  assert.equal(clampBatch(12), 12);
  assert.equal(clampBatch(18.9), 18);
  assert.equal(clampBatch(500), 24);
  assert.equal(clampBatch(NaN), 12);
});

test('the pool opens on the published dozen and then allows a few products per category', () => {
  const cands = Array.from({ length: 60 }, (_, i) => pick({ category: `c${i % 5}`, score: 90 - i }));
  const pool = buildFeedPool(cands);
  const perCat = new Map<string, number>();
  for (const p of pool) perCat.set(p.category, (perCat.get(p.category) || 0) + 1);
  assert.ok(Math.max(...perCat.values()) <= FEED_MAX_PER_CATEGORY);
  assert.equal(pool.length, new Set(pool.map((p) => p.productId)).size, 'no product twice');
  assert.ok(pool.length > 5 && pool.length <= 5 * FEED_MAX_PER_CATEGORY);
});

test('near-identical titles are not listed twice', () => {
  const a = pick({ title: 'Wireless bluetooth earbuds with charging case black', category: 'a', score: 90 });
  const b = pick({ title: 'Wireless bluetooth earbuds with charging case white', category: 'b', score: 80 });
  assert.equal(buildFeedPool([a, b]).length, 1);
});

test('an empty candidate list is an empty pool', () => {
  assert.deepEqual(buildFeedPool([]), []);
});

test('price drops need a real drop, and a surging product with one counts', () => {
  const real = drop();
  const surgingDrop = pick({ reason: 'surging', surge: 3, dropPct: DROP_MIN_PCT + 2, priceMedian: 22, price: 19, priceSeries: [22, 22, 22, 22, 22, 19] });
  const thin = pick({ reason: 'surging', surge: 3, dropPct: 30, priceSeries: [20, 14] });
  const plain = pick();
  assert.ok(isRealDrop(real));
  assert.ok(isRealDrop(surgingDrop));
  assert.ok(!isRealDrop(thin), 'under MIN_READINGS readings is not proof of a drop');
  assert.ok(!isRealDrop(plain));
  const cut = cutPool([plain, thin, surgingDrop, real], 'drops', 33);
  assert.deepEqual(cut.map((p) => p.productId).sort(), [real.productId, surgingDrop.productId].sort());
  assert.ok(cut[0].dropPct >= cut[1].dropPct, 'biggest drop first');
});

test('selling fast is ordered by recent orders per day', () => {
  const slow = pick({ recentPerDay: BESTSELLER_MIN_PER_DAY - 1 });
  const a = pick({ recentPerDay: 40 });
  const b = pick({ recentPerDay: 120 });
  const s = pick({ reason: 'surging', recentPerDay: 5, surge: 3 });
  const cut = cutPool([slow, a, b, s], 'fast', 33);
  assert.deepEqual(cut.map((p) => p.productId), [b.productId, a.productId, s.productId]);
});

test('under keeps only products priced below the budget, in pool order', () => {
  const cheap = pick({ price: 9.9 });
  const edge = pick({ price: 33 });
  const dear = pick({ price: 80 });
  assert.deepEqual(cutPool([dear, cheap, edge], 'under', 33).map((p) => p.productId), [cheap.productId]);
});

test('top rated needs the feedback floor and puts the best first', () => {
  const ok = pick({ rating: FEED_TOP_RATED_PCT });
  const best = pick({ rating: 99.5 });
  const low = pick({ rating: FEED_TOP_RATED_PCT - 0.1 });
  const unrated = pick({ rating: 0 });
  assert.deepEqual(cutPool([ok, low, unrated, best], 'top', 33).map((p) => p.productId), [best.productId, ok.productId]);
});

test('a chip with almost nothing in it is hidden, and all is always there', () => {
  const pool = [drop(), drop(), pick(), pick(), pick()];
  const ids = chipCounts(pool, 33).map((c) => c.id);
  assert.ok(ids.includes('all'));
  assert.ok(!ids.includes('drops'), `${FEED_MIN_CHIP} needed`);
  assert.deepEqual(chipCounts([], 33), [{ id: 'all', count: 0 }]);
});

test('lowest-in-N-days only from enough readings, and only at the lowest price', () => {
  const full = [30, 29, 28, 27, 26, 25];
  assert.equal(full.length >= MIN_READINGS, true);
  assert.equal(lowestReadings(25, full), full.length);
  assert.equal(lowestReadings(20, [20, 20, 20, 20, 20, 20]), null, 'a flat line is not a low');
  assert.equal(lowestReadings(25.01, full), null);
  assert.equal(lowestReadings(20, full.slice(0, MIN_READINGS - 1)), null, 'too few readings');
  assert.equal(lowestReadings(20, undefined), null);
  assert.equal(lowestReadings(0, full), null);
});

test('a card says what the data shows, in the region language', () => {
  const p = drop({ priceSeries: [26, 25, 25, 25, 25, 20], price: 20 });
  const he = toFeedCard(p, 'he', '₪', 'he-IL', 0);
  assert.equal(he.tone, 'drop');
  assert.equal(he.badge, '−20%');
  assert.equal(he.why, feedCopy('he').usually('₪25.00'));
  assert.equal(he.note, feedCopy('he').lowest(6));
  assert.equal(he.usual, 25);
  const en = toFeedCard(pick({ recentPerDay: 1234, reason: 'surging', surge: 3.5 }), 'en', '$', 'en-US', 4.6);
  assert.equal(en.tone, 'hot');
  // No "N× more orders" stamp: it never said what the multiplier was measured against.
  assert.equal(en.badge, '');
  assert.equal(en.why, '1,234 sold a day lately');
  assert.equal(en.note, undefined);
  assert.equal(en.stars, 4.6);
  const fr = toFeedCard(pick(), 'fr', '€', 'fr-FR', 0);
  assert.equal(fr.badge, feedCopy('fr').bestSeller);
});

test('a card with no lowest reading carries no note', () => {
  const p = drop({ priceSeries: [25, 25, 25, 25, 18, 20], price: 20 });
  assert.equal(toFeedCard(p, 'en', '€', 'en-IE', 0).note, undefined);
});

test('the live price re-measures the badge and can retire the card or its note', () => {
  const t = feedCopy('en');
  const p = drop({ priceSeries: [25, 25, 25, 25, 25, 20] });
  const card = toFeedCard(p, 'en', '€', 'en-IE', 0);
  assert.equal(settleCard({ ...card, price: 22.5 }, p.priceSeries, t)?.badge, '−10%');
  assert.equal(settleCard({ ...card, price: 22.5 }, p.priceSeries, t)?.note, undefined, 'no longer the lowest');
  assert.equal(settleCard({ ...card, price: 24 }, p.priceSeries, t), null, 'not a drop any more');
  assert.equal(settleCard(card, p.priceSeries, t)?.note, t.lowest(6));
});

test('every language has every line, whole and non-empty', () => {
  assert.deepEqual([...FEED_LANGS].sort(), ['de', 'en', 'es', 'fr', 'he', 'it', 'ru']);
  const regionLangs = new Set(Object.values(REGIONS).map((r) => r.lang));
  for (const l of regionLangs) assert.ok(FEED_LANGS.includes(l as never), `${l} has feed copy`);
  const en = feedCopy('en');
  for (const lang of FEED_LANGS) {
    const t = feedCopy(lang);
    const lines = [
      t.heading, t.sub, t.group, t.chips.all, t.chips.drops, t.chips.fast, t.chips.top, t.under('€10'),
      t.hint.drops(FEED_NUMBERS), t.hint.fast, t.hint.under('€10'), t.hint.top(FEED_NUMBERS),
      t.loadMore, t.loading, t.error, t.retry, t.empty, t.shown(12), t.usually('€9.99'), t.soldDay('290', 290),
      t.surge('3.5'), t.bestSeller, t.lowest(9), t.positive('98'), t.stripLabel,
    ];
    for (const line of lines) {
      assert.ok(line.trim().length > 0, `${lang} has an empty line`);
      assert.doesNotMatch(line, /undefined|NaN|\[object/, `${lang}: ${line}`);
      assert.doesNotMatch(line, /[→←]| · /, `${lang}: ${line}`);
    }
    if (lang !== 'en') {
      assert.notEqual(t.loadMore, en.loadMore, `${lang} load more is translated`);
      assert.notEqual(t.hint.top(FEED_NUMBERS), en.hint.top(FEED_NUMBERS), `${lang} hint is translated`);
    }
    // The numbers in the hints come from the modules that compute them.
    assert.ok(t.hint.drops(FEED_NUMBERS).includes(String(FEED_NUMBERS.dropPct)));
    assert.ok(t.hint.drops(FEED_NUMBERS).includes(String(FEED_NUMBERS.windowDays)));
    assert.ok(t.hint.top(FEED_NUMBERS).includes(String(FEED_TOP_RATED_PCT)));
  }
  assert.equal(feedCopy(undefined).loadMore, en.loadMore);
  assert.equal(feedCopy('xx').loadMore, en.loadMore);
});

test('the copy names no other site and promises no scarcity or clock', () => {
  const source = readFileSync(join(process.cwd(), 'lib/feed-copy.ts'), 'utf8');
  assert.doesNotMatch(source, /amazon|temu|ebay|walmart|shein|only \d+ left|hurry|ends in|countdown|people (are )?viewing/i);
});

test('the first batch is a dozen and the feed never uses infinite scroll', () => {
  assert.equal(FEED_FIRST, 12);
  const feed = readFileSync(join(process.cwd(), 'components/HomeFeed.tsx'), 'utf8');
  assert.doesNotMatch(feed, /IntersectionObserver|onScroll|addEventListener\(['"]scroll/);
  assert.match(feed, /feed_chip_select/);
  assert.match(feed, /feed_load_more/);
  assert.match(feed, /buy\b/);
});

test('the batch route is cached at the edge and validates its input', () => {
  const api = readFileSync(join(process.cwd(), 'pages/api/feed.ts'), 'utf8');
  assert.match(api, /PRICE_PAGE_CACHE/);
  assert.match(api, /s-maxage/);
  assert.match(api, /isValidRegion/);
  assert.match(api, /isFeedChip/);
  const cache = readFileSync(join(process.cwd(), 'lib/cache.ts'), 'utf8');
  assert.match(cache, /PRICE_PAGE_CACHE = 'public, s-maxage=\d+/);
});

test('the deal row sits above the trust text and is for phones only', () => {
  const page = readFileSync(join(process.cwd(), 'pages/[region]/index.tsx'), 'utf8');
  assert.ok(page.indexOf('<DealStrip') > page.indexOf('</form>'));
  assert.ok(page.indexOf('<DealStrip') < page.indexOf('t.trust(recordedOn(asOf'));
  const strip = readFileSync(join(process.cwd(), 'components/DealStrip.tsx'), 'utf8');
  assert.match(strip, /lg:hidden/);
  assert.match(strip, /overscroll-x-contain/);
});
