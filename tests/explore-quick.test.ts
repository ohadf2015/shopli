import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildExploreStrip, exploreCopy } from '../lib/explore-strip';
import { starterCards, starterCopy, trendFallbackCopy } from '../lib/starter-deals';
import { stripTrailingStars } from '../lib/clean-path';
import { giftThumbs } from '../lib/gift-thumbs';
import { pageType } from '../lib/analytics';
import { BEACON_SURFACES } from '../lib/discovery-beacon';
import { GAME_COPY, GAME_PROMO, TREND_TILE } from '../lib/game-copy';
import type { Recommendation } from '../lib/recommend';

const rec = (id: string, over: Partial<Recommendation> = {}): Recommendation => ({
  productId: id,
  title: `Product ${id}`,
  imageUrl: `https://ae01.alicdn.com/${id}.jpg`,
  currency: 'USD',
  price: 10,
  rating: 90,
  volume: 100,
  category: '',
  ...over,
});

const days = (prices: number[], volumeStep: number) =>
  prices.map((price, i) => ({ day: `2026-11-${String(20 + i).padStart(2, '0')}`, price, volume: 100 + i * volumeStep }));

test('explore strip: a verified drop is the chip, with the earlier price it is measured from', () => {
  const strip = buildExploreStrip([rec('a'), rec('b')], { a: days([20, 20, 20, 20, 20], 0) }, 'en')!;
  assert.equal(strip.cards.length, 2);
  assert.equal(strip.cards[0].tone, 'drop');
  assert.equal(strip.cards[0].badge, '−50%');
  assert.equal(strip.cards[0].usual, 20);
});

test('explore strip: without a drop, a strong daily rate is the chip, and a weak one falls back to the seller stars', () => {
  const strip = buildExploreStrip([rec('a'), rec('b')], { a: days([10, 10, 10, 10, 10], 25), b: days([10, 10, 10, 10, 10], 2) }, 'en')!;
  assert.equal(strip.cards[0].why, '25 sold a day');
  assert.equal(strip.cards[0].badge, '');
  assert.equal(strip.cards[1].why, '');
  assert.equal(strip.cards[1].stars, 4.5);
});

test('explore strip: skips products without a fresh price, hides under two cards, and the next link is a product not shown', () => {
  assert.equal(buildExploreStrip([rec('a'), rec('b', { price: null })], {}, 'en'), null);
  const strip = buildExploreStrip([rec('a'), rec('b'), rec('c'), rec('d'), rec('e'), rec('f')], {}, 'en')!;
  assert.deepEqual(strip.cards.map((c) => c.productId), ['a', 'b', 'c', 'd']);
  assert.equal(strip.nextId, 'e');
  const small = buildExploreStrip([rec('a'), rec('b')], {}, 'en')!;
  assert.equal(small.nextId, 'a');
});

test('explore strip copy exists in all seven site languages', () => {
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it', 'ru']) {
    assert.ok(exploreCopy(lang).heading && exploreCopy(lang).next, lang);
    assert.ok(starterCopy(lang).heading && trendFallbackCopy(lang).heading, lang);
    assert.ok(GAME_COPY[lang] && GAME_PROMO[lang] && TREND_TILE[lang], lang);
  }
});

test('starter cards: drops first with the rounded drop and its usual price, then the rest with sold a day', () => {
  const cards = starterCards(
    [
      { productId: '1', title: 'A', imageUrl: 'i1', price: 5, reason: 'surging', recentPerDay: 12.4 },
      { productId: '2', title: 'B', imageUrl: 'i2', price: 8, reason: 'price_drop', dropPct: 31.6, priceMedian: 12 },
      { productId: '3', title: 'C', imageUrl: '', price: 8, reason: 'price_drop', dropPct: 40 },
      { productId: '4', title: 'D', imageUrl: 'i4', price: 0, reason: 'bestseller' },
    ],
    'en'
  );
  assert.deepEqual(cards.map((c) => c.productId), ['2', '1']);
  assert.equal(cards[0].badge, '−32%');
  assert.equal(cards[0].usual, 12);
  assert.equal(cards[1].why, '12 sold a day');
});

test('clean path: trailing asterisks from chat formatting are removed, nothing else changes', () => {
  assert.equal(stripTrailingStars('/il/aliexpress-deals**'), '/il/aliexpress-deals');
  assert.equal(stripTrailingStars('/il/aliexpress-deals*'), '/il/aliexpress-deals');
  assert.equal(stripTrailingStars('/us/deals%2A%2A'), '/us/deals');
  assert.equal(stripTrailingStars('/il/aliexpress-deals'), null);
  assert.equal(stripTrailingStars('/us/product/123'), null);
  assert.equal(stripTrailingStars('/**'), null);
});

test('page type knows the game and the trend hub', () => {
  assert.equal(pageType('/us/game'), 'game');
  assert.equal(pageType('/il/game?ref=home_tile'), 'game');
  assert.equal(pageType('/eu/trend'), 'trend');
  assert.equal(pageType('/us/trend/some-slug'), 'trend');
  assert.equal(pageType('/us/trending'), 'trending');
});

test('the new rails are on the beacon allowlist', () => {
  for (const s of ['pdp_explore', 'wishlist_starter', 'compare_starter', 'trend_risers']) {
    assert.ok((BEACON_SURFACES as readonly string[]).includes(s), s);
  }
});

test('gift thumbs: only products that pass the theme slot words, most ordered first, each product on one card', () => {
  const rows = [
    { product_id: '1', title: 'Retro digital camera vintage mini', image_url: 'c1.jpg', volume: 500, price: 5 },
    { product_id: '2', title: 'CCD compact camera retro', image_url: 'c2.jpg', volume: 300, price: 5 },
    { product_id: '3', title: 'Unrelated garden hose', image_url: 'h.jpg', volume: 900, price: 5 },
    { product_id: '4', title: 'Retro digital camera no image', image_url: '', volume: 800, price: 5 },
  ];
  const thumbs = giftThumbs(rows, 'us');
  assert.deepEqual(thumbs['retro-cameras'], ['c1.jpg', 'c2.jpg']);
  assert.deepEqual(giftThumbs([], 'us'), {});
  assert.deepEqual(giftThumbs(null, 'us'), {});
});
