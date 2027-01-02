import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeVerdict, DROP_NEWS_DAYS, priceDropProof, sparklineSegments, verdictReason, type PricePoint } from '../lib/verdict';

function series(prices: number[], start = '2026-09-01', vol0 = 1000, perDay = 10): PricePoint[] {
  const t0 = Date.parse(start);
  return prices.map((price, i) => ({
    day: new Date(t0 + i * 86400000).toISOString().slice(0, 10),
    price,
    volume: vol0 + i * perDay,
  }));
}

test('too few readings → new, no price claims', () => {
  const v = computeVerdict({ priceNow: 5, rating: 98, history: series([5, 5, 5]) });
  assert.equal(v.kind, 'new');
  assert.equal(v.median, null);
});

test('well under its own median → good', () => {
  const v = computeVerdict({ priceNow: 8, rating: 97, history: series([12, 12, 13, 12, 11, 12, 12, 12, 12, 9]) });
  assert.equal(v.kind, 'good');
  assert.ok(v.vsMedianPct! <= -10);
});

test('lowest recorded price counts as good even if close to median', () => {
  const v = computeVerdict({ priceNow: 9.9, rating: 95, history: series(Array(10).fill(10)) });
  assert.equal(v.kind, 'good');
  assert.equal(v.isLowest, true);
});

test('a price is not called low before ten recorded days, however far it fell', () => {
  // The wig of 27 December: three days at 79.90, then 10.49.
  const v = computeVerdict({ priceNow: 10.49, rating: 97, history: series([79.9, 79.9, 79.9, 10.58, 10.49]) });
  assert.deepEqual([v.kind, v.median, v.vsMedianPct, v.isLowest], ['new', null, null, false]);
  const nine = computeVerdict({ priceNow: 8, rating: 97, history: series(Array(9).fill(12)) });
  assert.equal(nine.kind, 'new');
});

test('a price that never moved is not a lowest price', () => {
  const v = computeVerdict({ priceNow: 10, rating: 95, history: series([10, 10, 10, 10, 10, 10]) });
  assert.equal(v.isLowest, false);
  assert.equal(v.kind, 'fair');
});

test('sparkline keeps a 1% move small', () => {
  const { solid } = sparklineSegments(series([33, 32.8, 32.8, 32.8, 32.8]), 32.8, 320, 72);
  const ys = solid.join(' ').split(' ').map((pt) => Number(pt.split(',')[1]));
  assert.ok(Math.max(...ys) - Math.min(...ys) < 72 * 0.1);
});

test('well above its own median → wait', () => {
  const v = computeVerdict({ priceNow: 15, rating: 96, history: series([10, 10, 11, 10, 12, 10]) });
  assert.equal(v.kind, 'wait');
});

test('in the normal band → fair', () => {
  const v = computeVerdict({ priceNow: 10.5, rating: 96, history: series([10, 11, 10, 11, 10, 11]) });
  assert.equal(v.kind, 'fair');
});

test('low rating wins over a cheap price → mixed', () => {
  const v = computeVerdict({ priceNow: 5, rating: 80, history: series([10, 10, 10, 10, 10, 10]) });
  assert.equal(v.kind, 'mixed');
});

test('orders per day comes from the recent readings', () => {
  const v = computeVerdict({ priceNow: 10, rating: 96, history: series([10, 10, 10, 10, 10, 10, 10, 10], '2026-09-01', 1000, 25) });
  assert.equal(v.perDay, 25);
});

test('unsorted input and junk rows are handled', () => {
  const h = series([12, 12, 12, 12, 12]).reverse();
  h.push({ day: 'bad', price: 1, volume: 0 }, { day: '2026-09-09', price: 0, volume: 0 });
  const v = computeVerdict({ priceNow: 12, rating: 96, history: h });
  assert.equal(v.readings, 5);
});

test('reason text names the usual price and median window', () => {
  const v = computeVerdict({ priceNow: 8, rating: 97, history: series([12, 12, 13, 12, 11, 12, 12, 12, 12, 12]) });
  const s = verdictReason(v, 'en', (n) => `€${n.toFixed(2)}`);
  assert.match(s, /€12\.00/);
  const goodNotLowest = computeVerdict({ priceNow: 9, rating: 97, history: series([8, 12, 12, 12, 12, 12, 12, 12, 12, 12]) });
  assert.match(verdictReason(goodNotLowest, 'en', (n) => `€${n.toFixed(2)}`), /9-day median of €12\.00/);
});

test('sparkline breaks at a gap in the record instead of drawing a slide', () => {
  const h: PricePoint[] = [
    { day: '2026-09-01', price: 10, volume: 0 },
    { day: '2026-09-02', price: 10, volume: 0 },
    { day: '2026-10-01', price: 5, volume: 0 },
    { day: '2026-10-02', price: 5, volume: 0 },
  ];
  const { solid, gaps } = sparklineSegments(h, 5, 104, 50, 2);
  assert.equal(solid.length, 2);
  assert.equal(gaps.length, 1);
  const xs = solid[0].split(' ').map((p) => Number(p.split(',')[0]));
  assert.ok(xs[1] - xs[0] < 5, 'consecutive days sit close together');
});

/** The proof on the last day of `prices`, one a day. */
const proofOn = (prices: number[], listPrice?: number) => {
  const history = series(prices);
  const last = history[history.length - 1];
  return priceDropProof({ priceNow: last.price, history, today: last.day, listPrice });
};

test('drop proof: a price we recorded on several days, now clearly lower', () => {
  const d = proofOn([20, 20, 20, 20.2, 20, 20, 20, 19.9, 15, 15, 15])!;
  assert.deepEqual([d.wasPrice, d.pct, d.seen, d.wasDay], [20, 25, 8, '2026-09-08']);
});

test('drop proof: today counts as now, not as an earlier price', () => {
  const history = series([...Array(10).fill(20), 15]);
  assert.ok(priceDropProof({ priceNow: 15, history, today: '2026-09-11' }));
  assert.equal(priceDropProof({ priceNow: 15, history: history.slice(1), today: '2026-09-11' }), null, 'nine days before today');
});

test('drop proof: one spike reading is not proof', () => {
  assert.equal(proofOn([10, 10, 10, 10, 30, 10, 10, 10, 10, 10, 10]), null);
});

test('drop proof: a short old spike is no drop once the price has settled', () => {
  assert.equal(proofOn([29.29, 29.69, 30.59, 8.69, 8.59, 8.59, 8.49, 8.59, 8.59, 8.29, 8.29, 8.29]), null);
});

test('drop proof: a few dear days before today are not what it usually costs', () => {
  assert.equal(proofOn([4.39, 4.39, 4.39, 4.39, 4.39, 4.39, 4.39, 4.39, 13.34, 13.34, 3.29]), null);
});

test('drop proof: a price it already had before is no drop', () => {
  assert.equal(proofOn([15, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 15]), null);
});

test('drop proof: an earlier price above the seller’s own list price does not count', () => {
  const prices = [...Array(10).fill(20), 15];
  assert.ok(proofOn(prices, 30));
  assert.equal(proofOn(prices, 18), null);
});

test('drop proof: a drop stays for two weeks, then it is the price', () => {
  const lowFor = (days: number) => proofOn([...Array(30).fill(5.65), ...Array(days).fill(4.19)]);
  assert.equal(lowFor(DROP_NEWS_DAYS)!.pct, 26);
  assert.equal(lowFor(DROP_NEWS_DAYS + 1), null);
});

test('drop proof: no drop when the price is flat, up, barely lower, or the record is thin', () => {
  assert.equal(proofOn(Array(12).fill(10)), null);
  assert.equal(proofOn([...Array(11).fill(10), 12]), null);
  assert.equal(proofOn([...Array(11).fill(10), 9.4]), null);
  assert.equal(proofOn([79.9, 79.9, 79.9, 10.58, 10.49]), null);
});

test('drop proof: the latest earlier price wins over an older, higher one', () => {
  const d = proofOn([30, 30, 30, 20, 20, 20, 20, 20, 20, 20, 10, 10])!;
  assert.deepEqual([d.wasPrice, d.pct], [20, 50]);
});
