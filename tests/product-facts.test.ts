import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPdpDescription } from '../lib/pdp';
import { buildPdpMetaDescription } from '../lib/pdp-meta';
import { productJsonLd } from '../lib/seo';

const p: any = { title: 'Mic', price: 5, originalPrice: 10, discount: '50%', currency: 'EUR', freeShipping: false, rating: 98, volume: 10 };

test('descriptions never repeat the seller list price discount', () => {
  for (const lang of ['en', 'he', 'de', 'fr', 'es', 'it', 'ru']) {
    const d = lang === 'en' ? buildPdpDescription(p, false) : buildPdpMetaDescription(p, lang);
    assert.doesNotMatch(d, /50%|10[.,]00/, lang);
  }
});

test('the store is the seller, never the brand', () => {
  const ld: any = productJsonLd({ title: 'Mic', url: 'u', price: 5, currency: 'EUR', seller: "Stone's Store", sku: 12000 as any });
  assert.equal(ld.brand, undefined);
  assert.equal(ld.offers.seller.name, "Stone's Store");
  assert.equal(ld.sku, '12000');
});
