import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SearchProduct } from '../lib/aliexpress';
import { getProductCopy, saveProductCopy, withCards } from '../lib/product-copy';
import { resolvePdpProduct } from '../lib/pdp';
import { buildPdpMetaDescription } from '../lib/pdp-meta';
import { buildPdpDescription } from '../lib/pdp';

const product: SearchProduct = {
  id: '1005008077411770', sku: '', title: 'DINRGO Magnetic Kitchen Timer Digital Timer Manual Countdown Rotary Timer Mechanical Cooking Timer Cooking Shower Stopwatch',
  price: 2.07, originalPrice: 4.14, currency: 'EUR', imageUrl: 'https://x/i.jpg', images: [], affiliateLink: 'https://s.click.aliexpress.com/e/_abc',
  rating: 95, reviewCount: 0, volume: 10, category: '', categoryPath: '', shopName: '', shopId: '', discount: '50%', freeShipping: false,
};

test('a copy saved by an older version comes back without its commission or tracked link', async () => {
  const got = await getProductCopy(product.id, 'eu', async () => [{ body: { ...product, commissionRate: 9 } }]);
  assert.equal(got!.affiliateLink, `/api/go?id=${product.id}&region=eu`);
  assert.equal('commissionRate' in got!, false);
});

test('a product with a saved copy renders from it when the live lookup comes back empty', async () => {
  const sql = async (s: TemplateStringsArray) => (s.join('').includes('SELECT body') ? [{ body: { ...product, affiliateLink: '' } }] : []);
  const got = await resolvePdpProduct(product.id, 'eu', 'EUR', {
    getProductsByIds: async () => [],
    getStoredProduct: (id, r) => getProductCopy(id, r, sql),
    getDemoProductById: () => null,
  });
  assert.equal(got!.title, product.title);
  assert.equal(got!.affiliateLink, `/api/go?id=${product.id}&region=eu`);
});

test('a failing copy store never throws', async () => {
  const down = async () => { throw new Error('down'); };
  await saveProductCopy('eu', product, down);
  assert.equal(await getProductCopy(product.id, 'eu', down), null);
});

test('search descriptions use the page language and keep the price inside 160 characters', () => {
  for (const lang of ['de', 'fr', 'es', 'it', 'ru']) {
    const d = buildPdpMetaDescription(product, lang);
    assert.doesNotMatch(d, / for |seller|plus shipping/, lang);
    assert.match(d.slice(0, 160), /2,07/, lang);
  }
  assert.equal(buildPdpMetaDescription(product, 'en'), buildPdpDescription(product, false));
  assert.equal(buildPdpMetaDescription(product, 'he'), buildPdpDescription(product, true));
});

test('a saved copy carries a card with every field a list reads', async () => {
  const calls: any[][] = [];
  const sql = async (s: TemplateStringsArray, ...values: any[]) => { if (s.join('').includes('INSERT INTO product_copies')) calls.push(values); return []; };
  await saveProductCopy('eu', { ...product, id: '77' }, sql);
  const card = JSON.parse(calls[0][3]);
  assert.deepEqual(Object.keys(card).sort(), ['categoryPath', 'currency', 'imageUrl', 'price', 'rating', 'title', 'volume']);
  assert.equal(card.price, product.price);
});

test('a list read adds the card column on a database without it, and passes other errors on', async () => {
  const ran: string[] = [];
  const sql = async (s: TemplateStringsArray) => { ran.push(s.join('')); return []; };
  let tries = 0;
  const read = async () => { if (!tries++) throw Object.assign(new Error('no column'), { code: '42703' }); return 'rows'; };
  assert.equal(await withCards(sql, read), 'rows');
  assert.ok(ran.some((q) => q.includes('ADD COLUMN IF NOT EXISTS card')));
  await assert.rejects(withCards(sql, async () => { throw new Error('down'); }), /down/);
});
