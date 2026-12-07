import { test } from 'node:test';
import assert from 'node:assert/strict';
import { medianDailyRate, recentAndUsualRate } from '../lib/daily-rate';

const series = (start: string, volumes: number[]) =>
  volumes.map((volume, i) => ({ day: new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10), volume }));

test('a switched reading moves the median by nothing', () => {
  assert.equal(medianDailyRate(series('2026-11-27', [5841, 5861, 5897, 5927, 5979, 6082, 6014, 6022, 48418])), 33);
});

test('fewer than 3 one-day changes has no rate', () => {
  assert.equal(medianDailyRate(series('2026-12-01', [1, 2, 3])), null);
  assert.equal(medianDailyRate(series('2026-12-01', [1, 2, 3, 4])), 1);
});

test('a missed day splits its change over the gap, and order does not matter', () => {
  const r = [
    { day: '2026-12-05', volume: 160 },
    { day: '2026-12-01', volume: 100 },
    { day: '2026-12-02', volume: 110 },
    { day: '2026-12-04', volume: 150 },
  ];
  assert.equal(medianDailyRate(r), 10);
});

test('recent is the last 3 changes, usual the whole window', () => {
  assert.deepEqual(recentAndUsualRate(series('2026-12-01', [0, 10, 20, 30, 40, 100, 160, 220])), { usual: 10, recent: 60 });
  assert.equal(recentAndUsualRate(series('2026-12-01', [0, 10, 20])), null);
});
