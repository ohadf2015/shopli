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

test('a falling count reads as 0, never negative and never as sales', () => {
  // 3256810252926149 in the US, 2026-12-01 to 12-14: the count fell by 3,898 with three rebounds.
  const falling = [174531, 174531, 173719, 173321, 173788, 172765, 172423, 172198, 171973, 172455, 171440, 171119, 170691, 170633];
  assert.equal(medianDailyRate(series('2026-12-01', falling)), 0);
  assert.equal(medianDailyRate(series('2026-12-01', [500, 400, 300, 310])), 0);
});

test('one reset in a growing series does not move its rate', () => {
  // 3256806809603816 in the US: 5350 to 4506 in one day, growth on either side.
  const reset = [5011, 5208, 5208, 5320, 5350, 4506, 4575, 4701, 4701, 4775, 4845, 4918, 5909, 5985, 6008];
  assert.equal(medianDailyRate(series('2026-12-01', reset)), 71.5);
});
