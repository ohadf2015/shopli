import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeVerdict, priceDropProof, sparklineSegments, verdictReason, type PricePoint } from '../lib/verdict';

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
  const v = computeVerdict({ priceNow: 8, rating: 97, history: series([12, 12, 13, 12, 11, 12, 9]) });
  assert.equal(v.kind, 'good');
  assert.ok(v.vsMedianPct! <= -10);
});

test('lowest recorded price counts as good even if close to median', () => {
  const v = computeVerdict({ priceNow: 9.9, rating: 95, history: series([10, 10, 10, 10, 10, 10]) });
  assert.equal(v.kind, 'good');
  assert.equal(v.isLowest, true);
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

test('reason text names the usual price', () => {
  const v = computeVerdict({ priceNow: 8, rating: 97, history: series([12, 12, 13, 12, 11, 12, 12]) });
  const s = verdictReason(v, 'en', (n) => `€${n.toFixed(2)}`);
  assert.match(s, /€12\.00/);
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

test('drop proof: a price we recorded on several days, now clearly lower', () => {
  const h = series([20, 20, 20.2, 20, 19.9, 15, 15, 15]);
  const d = priceDropProof({ priceNow: 15, history: h })!;
  assert.ok(d);
  assert.equal(d.wasPrice, 20);
  assert.equal(d.pct, 25);
  assert.equal(d.seen, 5);
  assert.equal(d.wasDay, h[4].day);
});

test('drop proof: one spike reading is not proof', () => {
  assert.equal(priceDropProof({ priceNow: 10, history: series([10, 10, 10, 10, 30, 10, 10]) }), null);
});

test('drop proof: a short old spike is no drop once the price has settled', () => {
  const settled = [8.69, 8.59, 8.59, 8.49, 8.59, 8.59, 8.29, 8.29];
  assert.equal(priceDropProof({ priceNow: 8.29, history: series([29.29, 29.69, 30.59, ...settled]) }), null);
  assert.equal(priceDropProof({ priceNow: 8.29, history: series([29.29, 29.69, ...settled]) }), null);
});

test('drop proof: a drop days ago stays while today is still well under the usual price', () => {
  const d = priceDropProof({ priceNow: 4.19, history: series([5.65, 5.65, 5.65, 5.65, 4.19, 4.19, 4.19, 4.19]) })!;
  assert.equal(d.wasPrice, 5.65);
  assert.equal(d.pct, 26);
});

test('drop proof: no drop when the price is flat, up, or the history is thin', () => {
  assert.equal(priceDropProof({ priceNow: 10, history: series([10, 10, 10, 10, 10, 10]) }), null);
  assert.equal(priceDropProof({ priceNow: 12, history: series([10, 10, 10, 10, 10, 10]) }), null);
  assert.equal(priceDropProof({ priceNow: 5, history: series([10, 10, 10]) }), null);
});

test('drop proof: the latest earlier price wins over an older, higher one', () => {
  const d = priceDropProof({ priceNow: 10, history: series([30, 30, 20, 20, 20, 10, 10]) })!;
  assert.equal(d.wasPrice, 20);
  assert.equal(d.pct, 50);
});

test('drop proof: below 8% is noise', () => {
  assert.equal(priceDropProof({ priceNow: 9.4, history: series([10, 10, 10, 10, 10, 9.4]) }), null);
});
