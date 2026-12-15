import test from 'node:test';
import assert from 'node:assert/strict';
import { medianDailyRate, recentAndUsualRate, RECENT_CHANGES } from '../lib/daily-rate';
import { feedCopy } from '../lib/feed-copy';

test('a product that just took off reads higher on the home page, whose label says "lately"', () => {
  const volumes = [42880, 42965, 42945, 43032, 43053, 43071, 43267, 43512];
  const readings = volumes.map((volume, i) => ({ day: `2026-12-${String(8 + i).padStart(2, '0')}`, volume }));
  assert.equal(medianDailyRate(readings), 85);
  assert.equal(recentAndUsualRate(readings)!.recent, 196);
  assert.equal(RECENT_CHANGES, 3);
  assert.equal(feedCopy('en').soldDay('196', 196), '196 sold a day lately');
});
