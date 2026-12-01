import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SearchProduct } from '../lib/aliexpress';
import { getProductCopy, saveProductCopy, trackedBuyLink } from '../lib/product-copy';
import { resolvePdpProduct } from '../lib/pdp';
import { buildPdpMetaDescription } from '../lib/pdp-meta';
import { buildPdpDescription } from '../lib/pdp';

const product: SearchProduct = {
  id: '1005008077411770', sku: '', title: 'DINRGO Magnetic Kitchen Timer Digital Timer Manual Countdown Rotary Timer Mechanical Cooking Timer Cooking Shower Stopwatch',
  price: 2.07, originalPrice: 4.14, currency: 'EUR', imageUrl: 'https://x/i.jpg', images: [], affiliateLink: 'https://s.click.aliexpress.com/e/_abc',
  rating: 95, reviewCount: 0, volume: 10, category: '', categoryPath: '', shopName: '', shopId: '', discount: '50%', commissionRate: 7, freeShipping: false,
};

test('a stored copy always has a buy link we are credited for', () => {
  assert.equal(trackedBuyLink('1', product.affiliateLink), product.affiliateLink);
  for (const bad of [undefined, '', 'https://www.aliexpress.com/item/1.html?aff_fcid=x']) assert.equal(trackedBuyLink('1', bad), '/api/go?id=1');
});

test('a product with a saved copy renders from it when the live lookup comes back empty', async () => {
  const sql = async (s: TemplateStringsArray) => (s.join('').includes('SELECT body') ? [{ body: { ...product, affiliateLink: '' } }] : []);
  const got = await resolvePdpProduct(product.id, 'eu', 'EUR', {
    getProductsByIds: async () => [],
    getStoredProduct: (id, r) => getProductCopy(id, r, sql),
    getDemoProductById: () => null,
  });
  assert.equal(got!.title, product.title);
  assert.equal(got!.affiliateLink, `/api/go?id=${product.id}`);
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
