import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TREND_SCORE_VERSION,
  discountPct,
  computeTrendScore,
  rankTrending,
  normalizeTitleKey,
  dedupeAcrossSections,
  trendReasonLabel,
  type TrendCandidate,
} from '../lib/trending';

function cand(overrides: Partial<TrendCandidate>): TrendCandidate {
  return {
    id: '1',
    title: 'Wireless Earbuds Pro',
    price: 10,
    originalPrice: null,
    discount: '',
    rating: 90,
    volume: 1000,
    recentTrades: 50,
    category: 'Electronics',
    imageUrl: '',
    affiliateLink: 'https://example.com/aff',
    currency: 'EUR',
    ...overrides,
  };
}

test('score version is weighted-v1', () => {
  assert.equal(TREND_SCORE_VERSION, 'weighted-v1');
});

test('discountPct parses string discounts and falls back to price delta', () => {
  assert.equal(discountPct(cand({ discount: '53%' })), 53);
  assert.equal(discountPct(cand({ discount: '53' })), 53);
  assert.equal(discountPct(cand({ discount: '' })), 0);
  assert.equal(discountPct(cand({ price: 5, originalPrice: 10 })), 50);
  assert.equal(discountPct(cand({ price: 12, originalPrice: 10 })), 0);
});

test('cold-start score uses 50% discount + 30% momentum + 20% freshness', () => {
  const pool = [
    cand({ id: 'a', discount: '60%', volume: 10000, recentTrades: 500 }),
    cand({ id: 'b', discount: '0%', volume: 0, recentTrades: 0 }),
  ];
  const top = computeTrendScore(pool[0], pool);
  const bottom = computeTrendScore(pool[1], pool);
  // top is max on every component => 50 + 30 + 20 = 100
  assert.equal(Math.round(top.score), 100);
  assert.equal(bottom.score, 0);
  assert.ok(top.score > bottom.score);
});

test('cold-start weights: discount dominates momentum which dominates freshness', () => {
  const pool = [
    cand({ id: 'disc', discount: '80%', volume: 0, recentTrades: 0 }),
    cand({ id: 'mom', discount: '0%', volume: 50000, recentTrades: 0 }),
    cand({ id: 'fresh', discount: '0%', volume: 0, recentTrades: 5000 }),
  ];
  const byId = Object.fromEntries(pool.map((p) => [p.id, computeTrendScore(p, pool).score]));
  assert.equal(Math.round(byId.disc), 50);
  assert.equal(Math.round(byId.mom), 30);
  assert.equal(Math.round(byId.fresh), 20);
});

test('dominant component drives the reason', () => {
  const pool = [
    cand({ id: 'a', discount: '70%', volume: 10, recentTrades: 0 }),
    cand({ id: 'b', discount: '0%', volume: 99999, recentTrades: 9000 }),
  ];
  assert.equal(computeTrendScore(pool[0], pool).reason, 'price_drop');
  assert.equal(computeTrendScore(pool[1], pool).reason, 'order_momentum');
});

test('velocity data switches to the full weighted formula', () => {
  const pool = [
    cand({ id: 'viral', discount: '0%', volume: 0, recentTrades: 0 }),
    cand({ id: 'plain', discount: '0%', volume: 0, recentTrades: 0 }),
  ];
  const velocity = { viral: { clicks7d: 500, views7d: 900 } };
  const viral = computeTrendScore(pool[0], pool, velocity);
  const plain = computeTrendScore(pool[1], pool, velocity);
  assert.ok(viral.score > plain.score, 'click/view velocity lifts score');
  assert.equal(viral.reason, 'click_velocity');
});

test('rankTrending sorts by score desc, dedupes, assigns rank, caps limit', () => {
  const pool = [
    cand({ id: 'low', title: 'Wireless Earbuds Pro', discount: '5%', volume: 10, recentTrades: 0 }),
    cand({ id: 'high', title: 'Smart LED Strip Lights', discount: '80%', volume: 9000, recentTrades: 800 }),
    cand({ id: 'mid', title: 'Magnetic Phone Mount', discount: '40%', volume: 100, recentTrades: 10 }),
    cand({ id: 'high', title: 'Smart LED Strip Lights', discount: '80%', volume: 9000, recentTrades: 800 }), // dupe
  ];
  const ranked = rankTrending(pool, { limit: 10 });
  assert.equal(ranked.length, 3);
  assert.equal(ranked[0].product.id, 'high');
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].product.id, 'mid');
  assert.equal(ranked[2].rank, 3);
  const capped = rankTrending(pool, { limit: 2 });
  assert.equal(capped.length, 2);
});

test('rankTrending flags products with an empty pool gracefully', () => {
  assert.deepEqual(rankTrending([], { limit: 8 }), []);
});

test('normalizeTitleKey folds case, punctuation, units, and token order', () => {
  const a = 'Soowee 80cm Long Synthetic Hair White Purple Cosplay Wigs';
  const b = 'Soowee 80 CM Long Synthetic Hair, White Purple Cosplay Wigs!';
  assert.equal(normalizeTitleKey(a), normalizeTitleKey(b));
  // numbers survive so different models stay distinct
  assert.notEqual(normalizeTitleKey('iPhone 14 case'), normalizeTitleKey('iPhone 15 case'));
  assert.equal(normalizeTitleKey('!!!'), '');
});

test('rankTrending dedupes same-title products with different IDs, keeps best score', () => {
  const title = 'Earphone Clip Wireless Bluetooth Headphone Bone Conduction';
  const pool = [
    cand({ id: '1005006888776365', title, discount: '10%', volume: 35100, recentTrades: 100 }),
    cand({ id: '1005007345320109', title, discount: '40%', volume: 35100, recentTrades: 100 }),
    cand({ id: 'other', title: 'Oversized Colorful Sports Sunglasses UV400', discount: '5%' }),
  ];
  const ranked = rankTrending(pool, { limit: 10 });
  assert.equal(ranked.length, 2);
  // higher-scored duplicate wins
  assert.equal(ranked[0].product.id, '1005007345320109');
});

test('rankTrending dedupes near-dup titles (unit/punctuation variants, triple listing)', () => {
  const pool = [
    cand({ id: 's1', title: 'Oversized Colorful Sports Sunglasses' }),
    cand({ id: 's2', title: 'Oversized Colorful Sports Sunglasses UV400' }),
    cand({ id: 's3', title: 'oversized colorful sports sunglasses!' }),
    cand({ id: 'w1', title: 'Soowee 80cm Long Synthetic Hair White Purple Cosplay Wigs' }),
    cand({ id: 'w2', title: 'Soowee 80 CM Long Synthetic Hair White Purple Cosplay Wigs' }),
  ];
  const ranked = rankTrending(pool, { limit: 10 });
  assert.equal(ranked.length, 2, '3 sunglass dupes -> 1, 2 wig dupes -> 1');
  // equal scores -> id asc, so the first of each dupe cluster wins
  assert.deepEqual(ranked.map((r) => r.product.id), ['s1', 'w1']);
  // no two cards share a normalized title
  const keys = ranked.map((r) => normalizeTitleKey(r.product.title));
  assert.equal(new Set(keys).size, keys.length);
});

test('rankTrending keeps distinct products that share generic words', () => {
  const pool = [
    cand({ id: 'a', title: 'Wireless Bluetooth Earbuds Pro' }),
    cand({ id: 'b', title: 'Wireless Bluetooth Speaker Pro' }),
    cand({ id: 'c', title: 'Wireless Bluetooth Earbuds Max' }),
  ];
  const ranked = rankTrending(pool, { limit: 10 });
  assert.equal(ranked.length, 3);
});

test('trendReasonLabel returns localized human reasons', () => {
  assert.match(trendReasonLabel('price_drop', false), /seller.s discount/i);
  assert.match(trendReasonLabel('order_momentum', false), /popular/i);
  assert.match(trendReasonLabel('freshness', false), /new/i);
  assert.match(trendReasonLabel('price_drop', true), /[\u0590-\u05FF]/);
});

test('scores are deterministic for the same input', () => {
  const pool = [
    cand({ id: 'a', discount: '33%', volume: 123, recentTrades: 45 }),
    cand({ id: 'b', discount: '10%', volume: 4567, recentTrades: 8 }),
  ];
  const first = rankTrending(pool, { limit: 2 }).map((r) => r.score);
  const second = rankTrending(pool, { limit: 2 }).map((r) => r.score);
  assert.deepEqual(first, second);
});

test('dedupeAcrossSections drops rail titles from sections and dupes across sections', () => {
  const rail = [cand({ id: 'r1', title: 'Soowee 80cm Long Synthetic Hair White Purple Cosplay Wigs' })];
  const sectionA = [
    cand({ id: 'a1', title: 'Soowee 80 CM Long Synthetic Hair White Purple Cosplay Wigs' }), // rail dupe
    cand({ id: 'a2', title: '10pcs Double Ultra Soft Bamboo Charcoal Nano Toothbrushes' }),
    cand({ id: 'a3', title: '10pcs Double Ultra Soft Bamboo Charcoal Nano Toothbrushes Set' }), // in-section near-dup (tacked-on suffix)
    cand({ id: 'a4', title: '5pcs Matcha Whisk Set Bamboo Scoop' }),
  ];
  const sectionB = [
    cand({ id: 'b1', title: '10pcs Double Ultra Soft Bamboo Charcoal Nano Toothbrushes' }), // cross-section dupe
    cand({ id: 'b2', title: 'Multi-Purpose Round Furniture Risers' }),
  ];
  const [outA, outB] = dedupeAcrossSections(rail, [sectionA, sectionB], (p) => p.title);
  assert.deepEqual(outA.map((p) => p.id), ['a2', 'a4']);
  assert.deepEqual(outB.map((p) => p.id), ['b2']);
  // no normalized-title appears twice across rail + all sections
  const all = [...rail, ...outA, ...outB].map((p) => normalizeTitleKey(p.title));
  assert.equal(new Set(all).size, all.length);
});

test('dedupeAcrossSections keeps genuinely distinct titles and handles empty input', () => {
  const rail = [cand({ id: 'r1', title: 'Wireless Bluetooth Earbuds Pro' })];
  const sections = [
    [cand({ id: 's1', title: 'Wireless Bluetooth Speaker Pro' })],
    [],
  ];
  const [outA, outB] = dedupeAcrossSections(rail, sections, (p) => p.title);
  assert.deepEqual(outA.map((p) => p.id), ['s1']);
  assert.deepEqual(outB, []);
});

import { buildTrending as buildHomeTrending } from '../lib/trending';

const homePool = [
  { id: 'case', title: 'Glitter phone case', price: 5, originalPrice: 20, discount: '75%', rating: 98, volume: 8940 },
  { id: 'pad', title: 'Suction phone pad', price: 4, originalPrice: 30, discount: '87%', rating: 91.7, volume: 9025 },
  { id: 'rack', title: 'Wall storage rack', price: 9, originalPrice: 40, discount: '78%', rating: 0, volume: 0 },
  { id: 'earbuds', title: 'Clip-on earbuds', price: 106, originalPrice: 120, discount: '12%', rating: 96.4, volume: 14628 },
  { id: 'cable', title: 'USB-C 240W cable', price: 4, originalPrice: 5, discount: '10%', rating: 98, volume: 165330 },
];

test('home trending only features products that clear the featured bar', () => {
  const ids = buildHomeTrending(homePool, 8).map((t) => t.product.id);
  assert.ok(!ids.includes('pad'), 'a 91.7% product should not be featured');
  assert.ok(!ids.includes('rack'), 'a product with no rating or orders should not be featured');
});

test('home trending orders by measured sales per day when we have them', () => {
  const out = buildHomeTrending(homePool, 3, { case: 41 / 5, earbuds: 1006, cable: 941 });
  assert.deepEqual(out.map((t) => t.product.id), ['earbuds', 'cable', 'case']);
  assert.equal(out[0].reason, 'order_momentum');
  assert.deepEqual(out.map((t) => t.rank), [1, 2, 3]);
});

test('home trending falls back to the whole pool when nothing clears the bar', () => {
  const weak = [{ id: 'x', title: 'Thing', price: 1, rating: 80, volume: 50 }];
  assert.equal(buildHomeTrending(weak, 4).length, 1);
});

test('dedupePageSections keeps one of each item and each relisting across sections', async () => {
  const { dedupePageSections } = await import('../lib/trending');
  const a = { id: '1', title: '4mm Thick TPE Foldable Yoga Mat Easy to Store Travel Exercise Mat' };
  const relist = { id: '2', title: '4mm Thick TPE Foldable Yoga Mat Easy to Store Travel Exercise Mat' };
  const b = { id: '3', title: 'Adjustable Dumbbell Set 20kg' };
  const out = dedupePageSections([[a, relist, b], [b, { id: '4', title: 'Resistance Bands Set of 5' }]], (p) => p.id, (p) => p.title);
  assert.deepEqual(out.map((s) => s.map((p) => p.id)), [['1', '3'], ['4']]);
});
