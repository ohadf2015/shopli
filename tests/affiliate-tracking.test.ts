import { test } from 'node:test';
import assert from 'node:assert/strict';

import { ensureAffiliateTracking } from '../lib/aliexpress';
import { getDemoProducts } from '../lib/demo-products';
import { sanitizeWishlistIds } from '../lib/newsletter';

import { outHref } from '../lib/out-link';

// A hand-written aff_fcid credits nobody; only an s.click promotion link does.
// Untracked items keep their plain item URL, which pages render as /api/go?id=.

test('bare item URL stays a plain item URL (no fake aff_fcid)', () => {
  const out = ensureAffiliateTracking('https://www.aliexpress.com/item/1005007001.html', '1005007001');
  assert.equal(out, 'https://www.aliexpress.com/item/1005007001.html');
  assert.equal(outHref(out), '/api/go?id=1005007001');
});

test('a hand-written aff_ parameter is dropped, not trusted', () => {
  assert.equal(
    ensureAffiliateTracking('https://www.aliexpress.com/item/1005007001.html?aff_fcid=abc', '1005007001'),
    'https://www.aliexpress.com/item/1005007001.html',
  );
});

test('s.click deep links are left untouched', () => {
  const url = 'https://s.click.aliexpress.com/s/AbC123';
  assert.equal(ensureAffiliateTracking(url, '1'), url);
});

test('empty URL falls back to the item URL from the product id', () => {
  assert.equal(ensureAffiliateTracking('', '1005007001'), 'https://www.aliexpress.com/item/1005007001.html');
});

test('non-AliExpress URLs are left untouched', () => {
  const url = 'https://example.com/item/1.html';
  assert.equal(ensureAffiliateTracking(url, '1'), url);
});

test('every demo product leaves through /api/go', () => {
  for (const p of getDemoProducts('il', 'ILS')) {
    assert.doesNotMatch(p.affiliateLink, /aff_fcid=|^#$/, `demo product ${p.id} has a fake tracking link`);
    assert.equal(outHref(p.affiliateLink), `/api/go?id=${p.id}`);
  }
});

test('sanitizeWishlistIds keeps plausible ids, dedupes, drops junk', () => {
  const out = sanitizeWishlistIds([
    '1005007001',
    ' 1005007002 ',
    '1005007001', // dupe
    'abc',        // not numeric
    '123',        // too short
    '1'.repeat(25), // too long
    null,
    1005007003,   // numbers coerced
  ]);
  assert.deepEqual(out, ['1005007001', '1005007002', '1005007003']);
});

test('sanitizeWishlistIds caps at 50 and ignores non-arrays', () => {
  assert.equal(sanitizeWishlistIds(Array.from({ length: 80 }, (_, i) => String(100000000000 + i))).length, 50);
  assert.deepEqual(sanitizeWishlistIds('1005007001'), []);
  assert.deepEqual(sanitizeWishlistIds(undefined), []);
});
