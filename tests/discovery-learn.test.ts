import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankPicks, scoreTerms, type PickReason, type RankItem, type ScoreInput } from '../lib/ranking';
import {
  BOOST_MAX,
  BOOST_MIN,
  PRIOR_STRENGTH,
  boostsFor,
  learnFromRows,
  loadLearned,
  sampleBeta,
  type StatRow,
} from '../lib/discovery-learn';

type C = RankItem & ScoreInput;
const cand = (productId: string, title: string, category: string, reason: PickReason, recentPerDay: number): C => {
  const c: C = { productId, title, category, reason, recentPerDay, surge: 1.5, dropPct: reason === 'price_drop' ? 20 : 0, rating: 96, volume: 3000, score: 0 };
  return { ...c, score: scoreTerms(c).total };
};
const CANDS: C[] = [
  cand('a', 'french press steel', 'kitchen', 'surging', 40),
  cand('b', 'desk fan quiet', 'cooling', 'bestseller', 30),
  cand('c', 'blackout curtain', 'home', 'price_drop', 8),
  cand('d', 'phone mount car', 'auto', 'bestseller', 25),
  cand('e', 'baking mat silicone', 'baking', 'bestseller', 20),
];
const ids = (xs: C[]) => xs.map((x) => x.productId);

test('no data ranks exactly as before', async () => {
  const before = rankPicks(CANDS, { limit: 5 });
  assert.deepEqual(rankPicks(CANDS, { limit: 5, boosts: new Map() }), before);
  assert.equal(learnFromRows([], 'il', '2026-11-29'), null);
  assert.deepEqual(rankPicks(CANDS, { limit: 5, boosts: boostsFor(learnFromRows([], 'il', '2026-11-29'), CANDS) }), before);
  const learned = learnFromRows([{ dim: 'product', key: 'zz', impressions: 30, clicks: 3 }], 'il', '2026-11-29');
  assert.equal(boostsFor(learned, CANDS).size, 0, 'products and categories never seen keep a boost of exactly 1');
});

test('a database failure or a slow read means no learning, so the order is unchanged', async () => {
  const throwing = async () => {
    throw new Error('relation "discovery_stats" does not exist');
  };
  const slow = () => new Promise<never>(() => {});
  for (const sql of [throwing, slow, null]) {
    const learned = await loadLearned(sql as any, 'il', 20);
    assert.equal(learned, null);
    assert.deepEqual(rankPicks(CANDS, { limit: 5, boosts: boostsFor(learned, CANDS) }), rankPicks(CANDS, { limit: 5 }));
  }
});

test('posterior shrinks toward the category, then the region, and the boost is clamped', () => {
  const rows: StatRow[] = [
    { dim: 'category', key: 'kitchen', impressions: 1000, clicks: 50 },
    { dim: 'category', key: 'auto', impressions: 1000, clicks: 200 },
    { dim: 'product', key: 'x', impressions: 1000, clicks: 50 },
    { dim: 'product', key: 'y', impressions: 1000, clicks: 200 },
    { dim: 'product', key: 'z', impressions: 4, clicks: 9 },
  ];
  const l = learnFromRows(rows, 'il', '2026-11-29', new Map([['x', 'kitchen'], ['y', 'auto']]))!;
  const m0 = (254 + 0.05 * PRIOR_STRENGTH) / (2004 + PRIOR_STRENGTH);
  assert.ok(Math.abs(l.baseline.ctr - m0) < 1e-12);
  assert.equal(l.baseline.clicks, 254, 'clicks are capped at impressions');
  const kitchen = l.categories.get('kitchen')!;
  assert.ok(Math.abs(kitchen.ctr - (m0 * PRIOR_STRENGTH + 50) / (PRIOR_STRENGTH + 1000)) < 1e-12);
  assert.equal(l.categories.get('auto')!.boost, BOOST_MAX);
  assert.ok(kitchen.boost < 1 && kitchen.boost >= BOOST_MIN);
  assert.ok(Number.isFinite(l.products.get('z')!.ctr), 'more clicks than views must not produce NaN');
  for (const p of l.products.values()) assert.ok(p.boost >= BOOST_MIN && p.boost <= BOOST_MAX);
});

test('a product with no own data takes its category boost, and learning moves it up', () => {
  const rows: StatRow[] = [
    { dim: 'category', key: 'baking', impressions: 400, clicks: 120 },
    { dim: 'category', key: 'kitchen', impressions: 400, clicks: 4 },
    { dim: 'product', key: 'a', impressions: 400, clicks: 4 },
  ];
  const l = learnFromRows(rows, 'il', '2026-11-29')!;
  const boosts = boostsFor(l, CANDS);
  assert.equal(boosts.get('e'), l.categories.get('baking')!.boost);
  assert.ok(boosts.get('a')! < 1);
  const order = ids(rankPicks(CANDS, { limit: 5, boosts }));
  assert.ok(order.indexOf('e') < ids(rankPicks(CANDS, { limit: 5 })).indexOf('e'));
});

test('exploration is stable for a day and region, and varies across days', () => {
  assert.equal(sampleBeta(5, 95, '2026-11-29:il:a'), sampleBeta(5, 95, '2026-11-29:il:a'));
  assert.notEqual(sampleBeta(5, 95, '2026-11-29:il:a'), sampleBeta(5, 95, '2026-11-30:il:a'));
  const draws = Array.from({ length: 2000 }, (_, i) => sampleBeta(5, 95, `s${i}`));
  const mean = draws.reduce((a, b) => a + b, 0) / draws.length;
  assert.ok(Math.abs(mean - 0.05) < 0.005, `beta mean ${mean}`);
  assert.ok(draws.every((d) => d > 0 && d < 1));
  assert.ok(Math.abs(sampleBeta(0.4, 0.6, 'small') - 0.5) < 0.5);
});
