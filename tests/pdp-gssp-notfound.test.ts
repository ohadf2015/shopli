/**
 * Acceptance tests for PDP hard-404 (docs/specs/pdp-hard-404.md).
 *
 * Dual-failure (AE + demo both miss) must surface as Next.js `{ notFound: true }`,
 * not HTTP 200 + in-page not-found props. Demo fallback must still serve when AE fails.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SearchProduct } from '../lib/aliexpress';
import { getDemoProductById } from '../lib/demo-products';
import { resolvePdpProduct, pdpGsspWhenMissing } from '../lib/pdp';

function fakeProduct(id: string): SearchProduct {
  return {
    id,
    sku: '',
    title: `Product ${id}`,
    price: 1,
    originalPrice: null,
    currency: 'EUR',
    imageUrl: '',
    images: [],
    affiliateLink: `https://www.aliexpress.com/item/${id}.html`,
    rating: 0,
    reviewCount: 0,
    volume: 0,
    category: '',
    categoryPath: '',
    shopName: '',
    shopId: '',
    discount: '',
    commissionRate: 0,
    freeShipping: false,
  };
}

test('dual-failure: AE empty + unknown demo id → null product', async () => {
  const product = await resolvePdpProduct('invalid-stale-id-999', 'eu', 'EUR', {
    getProductsByIds: async () => [],
    getDemoProductById,
  });
  assert.equal(product, null);
});

test('dual-failure: AE throws + unknown demo id → null product', async () => {
  const product = await resolvePdpProduct('invalid-stale-id-999', 'eu', 'EUR', {
    getProductsByIds: async () => {
      throw new Error('upstream outage');
    },
    getDemoProductById,
  });
  assert.equal(product, null);
});

test('GSSP maps missing product to Next.js { notFound: true } (not props soft-404)', () => {
  const result = pdpGsspWhenMissing();
  assert.deepEqual(result, { notFound: true });
  assert.ok(!('props' in result), 'must not wrap notFound inside props (soft-404)');
});

test('demo fallback: AE empty but known catalog id → serves demo product', async () => {
  const product = await resolvePdpProduct('1005007001', 'eu', 'EUR', {
    getProductsByIds: async () => [],
    getDemoProductById,
  });
  assert.ok(product, 'demo product must be returned');
  assert.equal(product!.id, '1005007001');
  assert.equal(product!.currency, 'EUR');
  assert.match(product!.title, /Wireless Charger|מטען/i);
});

test('demo fallback: AE throws but known catalog id → serves demo product', async () => {
  const product = await resolvePdpProduct('1005007001', 'il', 'ILS', {
    getProductsByIds: async () => {
      throw new Error('network');
    },
    getDemoProductById,
  });
  assert.ok(product);
  assert.equal(product!.id, '1005007001');
  assert.equal(product!.currency, 'ILS');
});

test('AE hit: live product used without requiring demo', async () => {
  const live = fakeProduct('live-ae-42');
  let demoCalled = false;
  const product = await resolvePdpProduct('live-ae-42', 'eu', 'EUR', {
    getProductsByIds: async (ids) => {
      assert.deepEqual(ids, ['live-ae-42']);
      return [live];
    },
    getDemoProductById: (id, region, currency) => {
      demoCalled = true;
      return getDemoProductById(id, region, currency);
    },
  });
  assert.equal(product, live);
  assert.equal(demoCalled, false, 'demo must not be consulted when AE succeeds');
});

test('store fallback: AE empty but the daily sweep has it → serves the stored product', async () => {
  const product = await resolvePdpProduct('1005012466633371', 'uk', 'GBP', {
    getProductsByIds: async () => [],
    getStoredProduct: async (id) => ({ ...fakeProduct(id), currency: 'GBP' }),
    getDemoProductById,
  });
  assert.ok(product, 'stored product must be returned');
  assert.equal(product!.id, '1005012466633371');
  assert.equal(product!.currency, 'GBP');
});

test('store fallback: live product wins over the stored copy', async () => {
  const product = await resolvePdpProduct('42', 'eu', 'EUR', {
    getProductsByIds: async () => [{ ...fakeProduct('42'), title: 'live' }],
    getStoredProduct: async (id) => ({ ...fakeProduct(id), title: 'stored' }),
    getDemoProductById,
  });
  assert.equal(product!.title, 'live');
});

test('store fallback: store throws + unknown demo id → still a hard 404 (null)', async () => {
  const product = await resolvePdpProduct('invalid-stale-id-999', 'eu', 'EUR', {
    getProductsByIds: async () => [],
    getStoredProduct: async () => {
      throw new Error('db down');
    },
    getDemoProductById,
  });
  assert.equal(product, null);
});

test('live budget: slow AliExpress answer → stored copy served', async () => {
  const stored = fakeProduct('slow-1');
  stored.title = 'stored';
  const started = Date.now();
  const product = await resolvePdpProduct('slow-1', 'eu', 'EUR', {
    getProductsByIds: () => new Promise((resolve) => setTimeout(() => resolve([fakeProduct('slow-1')]), 2000)),
    getStoredProduct: async () => stored,
    getDemoProductById,
    liveBudgetMs: 50,
  });
  assert.equal(product?.title, 'stored');
  assert.ok(Date.now() - started < 1000, 'must not wait for the slow live call');
});

test('live budget: slow answer and nothing stored → still waits for live', async () => {
  const product = await resolvePdpProduct('slow-2', 'eu', 'EUR', {
    getProductsByIds: () => new Promise((resolve) => setTimeout(() => resolve([fakeProduct('slow-2')]), 100)),
    getStoredProduct: async () => null,
    getDemoProductById,
    liveBudgetMs: 20,
  });
  assert.equal(product?.id, 'slow-2');
});

test('live budget: fast live answer wins over stored', async () => {
  let storedCalled = false;
  const product = await resolvePdpProduct('fast-1', 'eu', 'EUR', {
    getProductsByIds: async () => [fakeProduct('fast-1')],
    getStoredProduct: async () => {
      storedCalled = true;
      return null;
    },
    getDemoProductById,
    liveBudgetMs: 1000,
  });
  assert.equal(product?.title, 'Product fast-1');
  assert.equal(storedCalled, false);
});

test('live budget: a live call that never answers and nothing stored ends in not-found, not a hang', async () => {
  const started = Date.now();
  const product = await resolvePdpProduct('hung-1', 'eu', 'EUR', {
    getProductsByIds: () => new Promise(() => undefined),
    getStoredProduct: async () => null,
    getDemoProductById,
    liveBudgetMs: 20,
    liveGraceMs: 60,
  });
  assert.equal(product, null);
  assert.ok(Date.now() - started < 1000);
});
