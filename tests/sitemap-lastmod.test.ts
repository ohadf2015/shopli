import test from 'node:test';
import assert from 'node:assert/strict';
import { lastChanged } from '../lib/index-pages';

test('a product page lastmod is its last price change, not the daily refresh', () => {
  assert.equal(lastChanged('2026-12-02', '2026-12-09T03:00:00Z'), '2026-12-02');
  assert.equal(lastChanged(null, '2026-12-09T03:00:00Z'), '2026-12-09');
});
