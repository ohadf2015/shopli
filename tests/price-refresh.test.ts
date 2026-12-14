import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SearchProduct } from '../lib/aliexpress';
import { batchByRegion, offerOf, REPRICE_AFTER_HOURS, savePrices } from '../lib/price-refresh';
import { PRICE_FRESH_MS } from '../lib/recommend';

const product = (id: string, price: number) =>
  ({ id, price, originalPrice: 9, currency: 'EUR', discount: '50%', rating: 95, volume: 200, title: 'New title', images: ['x'], affiliateLink: 'bare' }) as unknown as SearchProduct;

function recorder() {
  const calls: Array<{ text: string; values: any[] }> = [];
  const sql = async (s: TemplateStringsArray, ...values: any[]) => { calls.push({ text: s.join('?'), values }); return []; };
  return { sql, calls };
}

test('prices are read again well before the page stops showing them', () => {
  assert.ok(PRICE_FRESH_MS - REPRICE_AFTER_HOURS * 3600_000 >= 12 * 3600_000);
});

test('a call holds one region and at most the given number of products', () => {
  const due = [{ id: '1', region: 'us' }, { id: '2', region: 'de' }, { id: '3', region: 'us' }, { id: '4', region: 'us' }];
  assert.deepEqual(batchByRegion(due, 2), [{ region: 'us', ids: ['1', '3'] }, { region: 'de', ids: ['2'] }, { region: 'us', ids: ['4'] }]);
});

test('a refreshed price leaves the saved title, photos and tracked buy link alone', () => {
  const keys = Object.keys(offerOf(product('1', 5)));
  for (const k of ['title', 'images', 'imageUrl', 'affiliateLink']) assert.ok(!keys.includes(k), k);
});

test('products AliExpress left out or sent without a price are marked tried, never freshly priced', async () => {
  const { sql, calls } = recorder();
  const n = await savePrices(sql, 'de', ['1', '2', '3'], [product('1', 5), product('2', 0), product('99', 4)]);
  assert.equal(n, 1);
  for (const c of calls) {
    const ids = c.values.find((v) => Array.isArray(v));
    if (c.text.includes('priced_at = now()')) assert.deepEqual(ids, ['1']);
    else assert.deepEqual(ids, ['2', '3']);
  }
  assert.equal(calls.length, 4);
});
