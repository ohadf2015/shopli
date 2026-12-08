import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  passesQualityGate,
  qualityScore,
  qualityTier,
  filterQuality,
  QUALITY_MIN_RATE,
  QUALITY_MIN_VOLUME,
} from '../lib/quality';

test('rejects products below the measured floor', () => {
  assert.equal(passesQualityGate({ rating: 88, volume: 5000 }), false);
  assert.equal(passesQualityGate({ rating: 98, volume: 40 }), false);
  assert.equal(passesQualityGate({ rating: QUALITY_MIN_RATE, volume: QUALITY_MIN_VOLUME }), true);
});

test('a missing signal is not a bad signal', () => {
  // The affiliate API omits fields during a bad patch; rejecting on 0 would
  // silently drop whole responses.
  assert.equal(passesQualityGate({ rating: 0, volume: 0 }), true);
  assert.equal(passesQualityGate({}), true);
});

test('rating outranks volume, volume breaks ties', () => {
  assert.ok(qualityScore({ rating: 98, volume: 200 }) > qualityScore({ rating: 92, volume: 90000 }));
  assert.ok(qualityScore({ rating: 95, volume: 9000 }) > qualityScore({ rating: 95, volume: 150 }));
});

test('top tier needs both a high rating and proof of sales', () => {
  assert.equal(qualityTier({ rating: 98, volume: 5000 }), 'top');
  assert.equal(qualityTier({ rating: 98, volume: 200 }), 'good');
  assert.equal(qualityTier({ rating: 70, volume: 5000 }), 'weak');
});

test('filterQuality drops the tail and ranks the rest', () => {
  const out = filterQuality([
    { id: 'weak', rating: 70, volume: 5000 },
    { id: 'ok', rating: 91, volume: 800 },
    { id: 'best', rating: 99, volume: 9000 },
  ] as Array<{ id: string; rating: number; volume: number }>);
  assert.deepEqual(out.map((p) => p.id), ['best', 'ok']);
});

test('filtering never empties a non-empty list', () => {
  // An empty category page is worse than a mediocre product on it.
  const junk = [{ id: 'a', rating: 82, volume: 3 }, { id: 'b', rating: 86, volume: 2 }];
  const out = filterQuality(junk);
  assert.equal(out.length, 2);
  assert.equal(out[0].id, 'b'); // still ranked, best-of-a-bad-lot first
});

import { passesFeaturedGate, rankForFeature, FEATURED_MIN_RATE, FEATURED_MIN_VOLUME } from '../lib/quality';

test('featured gate needs a known high rating and real sales', () => {
  assert.equal(passesFeaturedGate({ rating: FEATURED_MIN_RATE, volume: FEATURED_MIN_VOLUME }), true);
  assert.equal(passesFeaturedGate({ rating: 98, volume: 900 }), false);
  assert.equal(passesFeaturedGate({ rating: 91.7, volume: 9000 }), false);
  // The 0 / 0 storage rack that sat in the homepage hero.
  assert.equal(passesFeaturedGate({ rating: 0, volume: 0 }), false);
});

test('rankForFeature puts featured products first, rating before orders', () => {
  const out = rankForFeature([
    { id: 'volume-only', rating: 91, volume: 90000 },
    { id: 'unknown', rating: 0, volume: 0 },
    { id: 'strong', rating: 98, volume: 5000 },
    { id: 'strong-more-orders', rating: 95, volume: 60000 },
    { id: 'weak', rating: 80, volume: 5000 },
  ]);
  assert.deepEqual(out.map((p) => p.id), ['strong', 'strong-more-orders', 'volume-only', 'unknown']);
});

test('rankForFeature never empties a list', () => {
  const out = rankForFeature([{ id: 'a', rating: 70, volume: 50 }]);
  assert.equal(out.length, 1);
});

test('rankForFeature ignores commission rate', () => {
  const out = rankForFeature([
    { id: 'low', rating: 96, volume: 2000, commissionRate: 1 },
    { id: 'high', rating: 96, volume: 2000, commissionRate: 18 },
  ]);
  assert.deepEqual(out.map((p) => p.id), ['low', 'high']);
});
