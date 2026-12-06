import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripTrackingParams } from '../lib/tracking-params';

test('campaign tags are removed and real parameters stay', () => {
  const url = new URL('https://x.test/us/search?q=lamp&utm_source=chatgpt.com&utm_medium=x&fbclid=1&page=2');
  assert.equal(stripTrackingParams(url), true);
  assert.equal(url.search, '?q=lamp&page=2');
});

test('an untagged URL is left alone', () => {
  const url = new URL('https://x.test/deals?region=il&utmost=1');
  assert.equal(stripTrackingParams(url), false);
  assert.equal(url.search, '?region=il&utmost=1');
});
