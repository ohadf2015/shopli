import './ali-env';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

type Copy = { price: number; hoursOld: number; noOffer?: boolean };
let copies: Record<string, Copy> = {};
let databaseDown = false;
let reads = 0;

const neonPath = require.resolve('@neondatabase/serverless');
require.cache[neonPath] = { id: neonPath, filename: neonPath, loaded: true, exports: { neon: () => async (q: TemplateStringsArray, ...values: any[]) => {
  if (databaseDown) throw new Error('down');
  const text = q.join('?');
  if (!text.includes('FROM product_copies') || !text.includes('product_id = ANY')) return [];
  reads++;
  assert.match(text, /price_tried_at IS NULL OR price_tried_at <=/, 'a product with no offer now is asked about live');
  const maxAgeHours = Number(values[3]) / 3600;
  return (values[0] as string[]).filter((id) => copies[id] && copies[id].hoursOld < maxAgeHours && !copies[id].noOffer).map((id) => ({
    product_id: id,
    body: { id, title: `Saved ${id}`, price: copies[id].price, originalPrice: null, currency: 'EUR', discount: '', affiliateLink: 'https://s.click.aliexpress.com/e/x' },
    priced_at: new Date(Date.now() - copies[id].hoursOld * 3600_000),
  }));
} } } as any;

import { getProductsByIds, withProductPageOffers, type SearchProduct } from '../lib/aliexpress';
import { asSweep } from '../lib/ali-limiter';
import { offersChecked } from '../lib/cache';

const REFUSED = { error_response: { code: 'ApiCallLimit', msg: 'this ban will last 0 seconds' } };
const EMPTY = {
  aliexpress_affiliate_productdetail_get_response: { resp_result: { resp_code: 405 } },
  aliexpress_affiliate_product_query_response: { resp_result: { resp_code: 405 } },
};
const LIVE = 8;
const live = (ids: string) => ({ aliexpress_affiliate_productdetail_get_response: { resp_result: { resp_code: 200, result: { products: {
  product: ids.split(',').map((id) => ({ product_id: id, product_title: 'Live', target_sale_price: String(LIVE), target_sale_price_currency: 'EUR' })),
} } } } });

let answer: (method: string, ids: string) => unknown;
let asked: string[] = [];
const realFetch = globalThis.fetch;
beforeEach(() => {
  copies = {};
  databaseDown = false;
  reads = 0;
  asked = [];
  answer = (_m, ids) => live(ids);
  process.env.DATABASE_URL = 'postgres://fake';
  globalThis.fetch = (async (url: string) => {
    const q = new URL(url).searchParams;
    asked.push(q.get('product_ids')!);
    return Response.json(answer(q.get('method')!, q.get('product_ids')!));
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.DATABASE_URL;
  delete process.env.PDP_LIVE_FIRST;
});

const card = (id: string, price: number) => ({ id, title: id, price, originalPrice: null, currency: 'EUR', discount: '' }) as unknown as SearchProduct;
const shown = (cards: SearchProduct[]) => cards.map((c) => [c.id, c.price]);

test('a card shows the saved price its product page shows, and only products without one are asked about', async () => {
  copies = { '1001': { price: 5, hoursOld: 20 }, '1002': { price: 6, hoursOld: 40 }, '1003': { price: 7, hoursOld: 1, noOffer: true } };
  const cards = await withProductPageOffers(['1001', '1002', '1003', '1004'].map((id) => card(id, 9)), 'eu');
  assert.deepEqual(shown(cards), [['1001', 5], ['1002', LIVE], ['1003', LIVE], ['1004', LIVE]]);
  assert.equal(asked.join(',').includes('1001'), false);
});

test('a refused lookup beside a saved price keeps its card, unchecked', async () => {
  copies = { '1101': { price: 5, hoursOld: 1 } };
  answer = () => REFUSED;
  const cards = await withProductPageOffers([card('1101', 9), card('1102', 9)], 'eu');
  assert.deepEqual(shown(cards), [['1101', 5], ['1102', 9]]);
  assert.equal(offersChecked(cards), false);
});

test('an empty first answer with a refused second lookup is not "gone"', async () => {
  copies = { '1201': { price: 5, hoursOld: 1 } };
  answer = (method) => (method.includes('productdetail') ? EMPTY : REFUSED);
  const cards = await withProductPageOffers([card('1201', 9), card('1202', 9)], 'eu');
  assert.deepEqual(shown(cards), [['1201', 5], ['1202', 9]]);
  answer = () => EMPTY;
  assert.deepEqual(shown(await withProductPageOffers([card('1201', 9), card('1203', 9)], 'eu')), [['1201', 5]], 'a product both lookups leave out is dropped');
});

test('with nothing saved, a total outage still fails', async () => {
  answer = () => REFUSED;
  await assert.rejects(getProductsByIds(['1301'], 'eu', { asOnPage: true, throwOnFailure: true }));
  assert.equal(offersChecked(await withProductPageOffers([card('1301', 9)], 'eu')), false);
});

test('an unreadable database, the live-first switch and a background job all ask AliExpress', async () => {
  copies = { '1401': { price: 5, hoursOld: 1 } };
  const price = async () => (await getProductsByIds(['1401'], 'eu', { asOnPage: true, offerOnly: true }))[0].price;
  assert.equal(await price(), 5);
  assert.equal(await asSweep('trend-snapshot', price), LIVE);
  process.env.PDP_LIVE_FIRST = '1';
  assert.equal(await price(), LIVE);
  delete process.env.PDP_LIVE_FIRST;
  databaseDown = true;
  assert.equal(await price(), LIVE);
});

test('a page of twenty cards reads the database once and asks AliExpress once', async () => {
  const ids = Array.from({ length: 20 }, (_, i) => String(1501 + i));
  for (const id of ids.slice(0, 10)) copies[id] = { price: 5, hoursOld: 1 };
  const cards = await withProductPageOffers(ids.map((id) => card(id, 9)), 'eu');
  assert.deepEqual(cards.map((c) => c.price), ids.map((_, i) => (i < 10 ? 5 : LIVE)));
  assert.deepEqual({ reads, calls: asked.length }, { reads: 1, calls: 1 });
});
