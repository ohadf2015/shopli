import test from 'node:test';
import assert from 'node:assert/strict';
import { cheapestSeller, pickCandidates, pickPageSize, priceInUsd } from '../lib/blog-picks';
import { blogPosts, isBlogPostInRegion } from '../lib/blog';

test('priceInUsd converts the currencies the regions use, and gives up on others', () => {
  assert.equal(priceInUsd(10, 'USD'), 10);
  const ilsTen = priceInUsd(36, 'ILS') ?? 0;
  assert.ok(ilsTen > 9 && ilsTen < 12);
  assert.ok((priceInUsd(10, 'EUR') ?? 0) > 10);
  assert.ok((priceInUsd(10, 'gbp') ?? 0) > 10);
  assert.equal(priceInUsd(10, 'JPY'), null);
  assert.equal(priceInUsd(10, undefined), null);
});

test('a price floor drops the accessories but keeps the order the API returned', () => {
  // Shapes of the 2026-11-15 "power bank 20000mAh 22.5W" results for il.
  const results = [
    { id: 'toocki', price: 50.38, currency: 'ILS' },
    { id: 'essager', price: 81.69, currency: 'ILS' },
    { id: 'empty-18650-shell', price: 23.98, currency: 'ILS' },
    { id: 'qoovi', price: 50.39, currency: 'ILS' },
  ];
  assert.deepEqual(pickCandidates(results, 10).map((p) => p.id), ['toocki', 'essager', 'qoovi']);
});

test('no floor means no filtering', () => {
  const results = [{ price: 1, currency: 'USD' }, { price: 2, currency: 'USD' }];
  assert.equal(pickCandidates(results), results);
});

test('an unconvertible currency is kept rather than emptying the pick', () => {
  assert.equal(pickCandidates([{ price: 1, currency: 'XYZ' }], 50).length, 1);
});

test('titleIncludes keeps only the named model, with no fallback', () => {
  const results = [
    { id: 'a810', title: '70mai A810 4K+1080P dash cam', price: 97, currency: 'USD' },
    { id: 'a810s', title: '70mai a810s 4K dash cam', price: 97, currency: 'USD' },
  ];
  assert.deepEqual(pickCandidates(results, 50, ['A810S']).map((p) => p.id), ['a810s']);
  assert.equal(pickCandidates(results.slice(0, 1), 50, ['A810S']).length, 0);
});

test('a floored pick asks for a wider result page', () => {
  assert.equal(pickPageSize({ name: 'a', keyword: 'a' }), 6);
  assert.equal(pickPageSize({ name: 'a', keyword: 'a', minPriceUsd: 10 }), 20);
  assert.equal(pickPageSize({ name: 'a', keyword: 'a', titleIncludes: ['X1'] }), 20);
});

test('every guide links only to posts that exist, and every pick has a keyword', () => {
  for (const post of blogPosts) {
    for (const slug of post.relatedPosts || []) {
      assert.ok(isBlogPostInRegion(slug, 'il') || isBlogPostInRegion(slug, 'us'), `${post.slug} links to missing post ${slug}`);
    }
    for (const pick of post.relatedProducts) {
      assert.ok(pick.keyword.trim(), `${post.slug} has a pick without a keyword`);
    }
  }
});

test('slugs are unique', () => {
  const slugs = blogPosts.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
});

test('cheapestSeller keeps the same model, drops weak sellers, and takes the lowest price', () => {
  const pick = { name: 'PD100X', keyword: 'maono pd100x', titleIncludes: ['PD100X'] };
  const results = [
    { id: 'official', title: 'MAONO PD100X USB/XLR', price: 47.19, currency: 'USD', rating: 98.8, volume: 166 },
    { id: 'reseller', title: 'Maono pd100x dynamic mic', price: 44.5, currency: 'USD', rating: 97, volume: 300 },
    { id: 'weak', title: 'MAONO PD100X', price: 30, currency: 'USD', rating: 80, volume: 500 },
    { id: 'other-model', title: 'MAONO PD200W', price: 20, currency: 'USD', rating: 99, volume: 900 },
    { id: 'unsold-spare', title: 'PD100X replacement windscreen', price: 3, currency: 'USD', rating: 0, volume: 0 },
  ];
  assert.equal(cheapestSeller(results, pick)?.id, 'reseller');
  assert.equal(cheapestSeller([], pick), null);
  assert.equal(cheapestSeller(results, { ...pick, sellerCompare: false }), null);
  assert.equal(cheapestSeller(results, { name: 'x', keyword: 'x' }), null);
});

test('titleExcludes drops accessories that name the model', () => {
  const results = [
    { title: 'FIFINE K688 boom arm stand', price: 40, currency: 'USD' },
    { title: 'FIFINE K688 Dynamic Microphone', price: 51, currency: 'USD' },
  ];
  assert.deepEqual(pickCandidates(results, undefined, ['K688'], ['boom arm']).map((p) => p.price), [51]);
});
