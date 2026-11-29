import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cacheKey, staleSeconds, worthKeeping } from '../lib/api-cache';

test('api cache keys ignore the per-call signature and skip uncached methods', () => {
  const a = cacheKey({ method: 'aliexpress.affiliate.productdetail.get', product_ids: '1', timestamp: '1', sign: 'x' });
  const b = cacheKey({ product_ids: '1', method: 'aliexpress.affiliate.productdetail.get', timestamp: '2', sign: 'y' });
  assert.ok(a);
  assert.equal(a, b);
  assert.notEqual(a, cacheKey({ method: 'aliexpress.affiliate.productdetail.get', product_ids: '2' }));
  assert.equal(cacheKey({ method: 'aliexpress.affiliate.order.list' }), null);
});

test('throttled and empty answers are never stored', () => {
  assert.equal(worthKeeping({ error_response: { code: 'ApiCallLimit' } }), false);
  assert.equal(worthKeeping({ aliexpress_affiliate_productdetail_get_response: { resp_result: { result: { products: {} } } } }), false);
  assert.equal(worthKeeping({}), false);
  assert.equal(worthKeeping({ r: { products: { product: [{ product_id: 1 }] } } }), true);
  assert.equal(worthKeeping({ r: { promos: { promo: [{ promo_name: 'Black Friday' }] } } }), true);
});

test('answers that carry prices are served stale for an hour at most', () => {
  assert.equal(staleSeconds('aliexpress.affiliate.productdetail.get'), 3600);
  assert.equal(staleSeconds('aliexpress.affiliate.product.query'), 3600);
  assert.equal(staleSeconds('aliexpress.affiliate.featuredpromo.products.get'), 3600);
  assert.equal(staleSeconds('aliexpress.affiliate.link.generate'), 6 * 3600);
});
