import { test } from 'node:test';
import assert from 'node:assert/strict';

import { starterCards, starterCopy, trendFallbackCopy } from '../lib/starter-deals';
import { stripTrailingStars } from '../lib/clean-path';
import { giftThumbs } from '../lib/gift-thumbs';
import { pageType } from '../lib/analytics';
import { BEACON_SURFACES } from '../lib/discovery-beacon';
import { GAME_COPY, GAME_PROMO, TREND_TILE } from '../lib/game-copy';

test('empty-page and game copy exists in all seven site languages', () => {
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it', 'ru']) {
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
  for (const s of ['wishlist_starter', 'compare_starter', 'trend_risers']) {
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
