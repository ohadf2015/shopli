import test from 'node:test';
import assert from 'node:assert/strict';
import { priceNote } from '../lib/price-note';
import { PRICE_PAGE_CACHE } from '../lib/cache';
import { staleSeconds } from '../lib/api-cache';

const LANGS = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'];

test('every language has its own price note and an unknown one reads English', () => {
  assert.equal(new Set(LANGS.map(priceNote)).size, LANGS.length);
  assert.equal(priceNote(undefined), priceNote('en'));
  assert.equal(priceNote('xx'), priceNote('en'));
});

test('a shown price really is a few hours old at most', () => {
  const page = [...PRICE_PAGE_CACHE.matchAll(/=(\d+)/g)].reduce((sum, m) => sum + Number(m[1]), 0);
  const answer = 600 + staleSeconds('aliexpress.affiliate.productdetail.get');
  assert.ok(page + answer <= 3 * 3600);
});
