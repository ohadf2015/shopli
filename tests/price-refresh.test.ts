import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { localListingId, type SearchProduct } from '../lib/aliexpress';
import { batchByRegion, markNotSold, offerOf, REPRICE_AFTER_HOURS, savePrices } from '../lib/price-refresh';
import { pdpPicksFromCatalogue, PRICE_FRESH_MS } from '../lib/recommend';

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

test('a refreshed price leaves the saved title, photos and tracked buy link alone', () => {
  const keys = Object.keys(offerOf(product('1', 5)));
  for (const k of ['title', 'images', 'imageUrl', 'affiliateLink']) assert.ok(!keys.includes(k), k);
});

test('a call holds one region and at most the given number of products', () => {
  const due = [{ id: '1', region: 'us' }, { id: '2', region: 'de' }, { id: '3', region: 'us' }, { id: '4', region: 'us' }];
  assert.deepEqual(batchByRegion(due, 2), [{ region: 'us', ids: ['1', '3'] }, { region: 'de', ids: ['2'] }, { region: 'us', ids: ['4'] }]);
});

test('a product with no offer is marked, never freshly priced', async () => {
  const { sql, calls } = recorder();
  await markNotSold(sql, 'de', ['1']);
  assert.ok(calls.length === 2 && calls.every((c) => c.text.includes('price_tried_at = now()') && !c.text.includes('priced_at')));
  await savePrices(sql, 'de', []);
  assert.equal(calls.length, 2);
});

test('outside the US a US listing number is asked for by its local number', () => {
  assert.equal(localListingId('3256812288574738', 'il'), '1005012474889490');
  assert.equal(localListingId('3256812288574738', 'us'), '3256812288574738');
  for (const id of ['1005012474889490', '32853338300', '4001148046473', 'abc']) assert.equal(localListingId(id, 'de'), id);
});

test('price lookups send the buyer country under the name each call reads', () => {
  const src = readFileSync('lib/aliexpress.ts', 'utf8');
  const calls = src.split(/method: 'aliexpress\.affiliate\./).slice(1).map((c) => c.slice(0, 450));
  const detail = calls.filter((c) => c.startsWith('productdetail.get'));
  assert.equal(detail.length, 2);
  for (const c of detail) assert.match(c, /\n\s+country: cfg\.shipToCountry/);
  for (const c of calls.filter((x) => x.startsWith('product.query'))) assert.match(c, /ship_to_country: cfg\.shipToCountry/);
});

test('product page picks use only products with a current price', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const row = (id: string, hours: number, title: string, path: string) => ({
    product_id: id, title, price: 10, currency: 'USD', image_url: 'x', product_type: 'Finds', category_path: path,
    volume: 5000, rating: 97, updated_at: new Date(now - hours * 3600_000).toISOString(),
  });
  const catalogue = [row('1', 1, 'ceramic teapot', 'Home > Kitchen'), row('2', 40, 'steel whisk', 'Home > Kitchen'), row('3', 40, 'dog leash', 'Pets > Dogs'), row('4', 30, 'yoga strap', 'Sport > Yoga')];
  const sets = pdpPicksFromCatalogue({ id: '9', title: 'bamboo spoon', price: 10, currency: 'USD', categoryPath: 'Home > Kitchen' }, catalogue, { now });
  assert.deepEqual([...sets.instead, ...sets.with, ...sets.surprise].map((p) => p.productId).sort(), ['1', '4']);
});

test('a price refresh moves the card with the price and fills a missing one from the body', async () => {
  const { sql, calls } = recorder();
  await savePrices(sql, 'de', [product('1', 5)]);
  const update = calls.find((c) => c.text.includes('UPDATE product_copies'))!;
  assert.match(update.text, /card = COALESCE\(c\.card, [\s\S]*\|\| t\.card::jsonb/);
  assert.deepEqual(JSON.parse(update.values[2][0]), { price: 5, currency: 'EUR', rating: 95, volume: 200 });
});
