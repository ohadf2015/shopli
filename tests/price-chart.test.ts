import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHART_COPY, chartReadings, nearestPoint, priceChart } from '../lib/price-chart';
import { computeVerdict, verdictLabel, verdictReason, type VerdictKind } from '../lib/verdict';

const h = (rows: Array<[string, number]>) => rows.map(([day, price]) => ({ day, price, volume: null }));

test('the line ends at the price on the page, once', () => {
  const past = h([['2026-12-02', 9], ['2026-12-01', 10], ['2026-12-03', 8]]);
  assert.deepEqual(chartReadings(past, 7, '2026-12-03').map((p) => p.price), [10, 9, 7]);
  assert.deepEqual(chartReadings(past, 7, null).map((p) => p.price), [10, 9, 8]);
});

test('two readings are not a chart', () => {
  assert.equal(priceChart(h([['2026-12-01', 10], ['2026-12-02', 9]]), null), null);
});

test('days without a reading break the line', () => {
  const c = priceChart(h([['2026-11-01', 10], ['2026-11-02', 10], ['2026-12-01', 8], ['2026-12-02', 8]]), 9)!;
  assert.equal(c.runs.length, 2);
  assert.equal(c.gaps.length, 1);
  assert.equal(c.low.day, '2026-12-02');
  assert.ok(c.usualY! > c.high.y && c.usualY! < c.low.y);
});

test('a one percent move stays nearly flat, and everything stays inside the plot', () => {
  const flat = priceChart(h([['2026-12-01', 100], ['2026-12-02', 101], ['2026-12-03', 100]]), 100)!;
  assert.ok(flat.low.y - flat.high.y < 6);
  const wild = priceChart(h([['2026-12-01', 1], ['2026-12-02', 500], ['2026-12-03', 3]]), 3)!;
  for (const p of wild.points) assert.ok(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100);
});

test('right to left puts the oldest day on the right', () => {
  const c = priceChart(h([['2026-12-01', 3], ['2026-12-02', 2], ['2026-12-03', 1]]), null, true)!;
  assert.deepEqual(c.points.map((p) => p.x), [100, 50, 0]);
  assert.equal(nearestPoint(c.points, 40), 1);
});

test('the verdict and the chart speak every language of the site', () => {
  const langs = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'];
  const kinds: VerdictKind[] = ['good', 'fair', 'wait', 'mixed', 'new'];
  const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
  const v = computeVerdict({ priceNow: 8, rating: 95, history: h(days.map((d) => [d, 10])) });
  for (const kind of kinds) {
    assert.equal(new Set(langs.map((l) => verdictLabel(kind, l))).size, langs.length, kind);
    assert.equal(new Set(langs.map((l) => verdictReason({ ...v, kind }, l, String))).size, langs.length, kind);
  }
  assert.equal(verdictLabel('good', 'xx'), verdictLabel('good', 'en'));
  assert.deepEqual(Object.keys(CHART_COPY).sort(), [...langs].sort());
});
