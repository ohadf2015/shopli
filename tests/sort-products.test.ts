import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortProducts, SORT_LABELS } from '../lib/sort-products';
import { buyCopy } from '../lib/buy-copy';

const items = [
  { id: 'a', price: 9, volume: 10, rating: 90 },
  { id: 'b', price: 0, volume: 500, rating: 0 },
  { id: 'c', price: 3, volume: 50, rating: 98 },
];
const ids = (l: { id: string }[]) => l.map((x) => x.id).join('');

test('each key orders as its label says and never mutates the input', () => {
  assert.equal(ids(sortProducts(items, 'orders')), 'bca');
  assert.equal(ids(sortProducts(items, 'price')), 'cab');
  assert.equal(ids(sortProducts(items, 'rating')), 'cab');
  assert.equal(ids(sortProducts(items, 'default')), 'abc');
  assert.equal(ids(items), 'abc');
});

test('every language labels every sort and has a one-line deal button', () => {
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it', 'ru']) {
    for (const k of ['label', 'default', 'orders', 'price', 'rating'] as const) assert.ok(SORT_LABELS[lang][k], `${lang}.${k}`);
    const short = buyCopy(lang).ctaShort;
    assert.ok(short && short.length <= 16 && !/AliExpress/i.test(short), lang);
  }
});
