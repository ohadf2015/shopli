import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAlertList } from '../lib/price-alert-admin';

test('the admin list joins each sign-up to its watched products, active ones first', () => {
  const list = buildAlertList(
    [
      { email: 'old@example.com', region: 'eu', source: 'shopli_price_alert', country: 'DE', subscribed_at: '2026-12-01T10:00:00Z', confirmed_at: null, unsubscribed_at: null, wishlist_ids: ['1005000000000001'] },
      { email: 'Shopper@example.com', region: 'es', source: 'shopli_price_alert', country: 'ES', subscribed_at: '2026-12-18T23:07:55Z', confirmed_at: '2026-12-18T23:10:00Z', unsubscribed_at: null, wishlist_ids: ['1005008660103911'] },
      { email: 'gone@example.com', region: 'us', source: 'shopli_price_alert', country: null, subscribed_at: '2026-12-20T00:00:00Z', confirmed_at: '2026-12-20T00:05:00Z', unsubscribed_at: '2026-12-21T00:00:00Z', wishlist_ids: null },
    ],
    [{ email: 'shopper@example.com', region: 'es', product_id: '1005008660103911', baseline_price: '1.82', last_price: '1.82', last_checked_at: '2026-12-23T07:00:00Z', alerted_at: null, target_price: '1.63' }],
  );
  assert.deepEqual(list.map((s) => s.status), ['active', 'waiting_confirm', 'unsubscribed']);
  assert.deepEqual(list[0].items, [{ productId: '1005008660103911', baseline: 1.82, lastPrice: 1.82, lastCheckedAt: '2026-12-23T07:00:00.000Z', alertedAt: null, target: 1.63 }]);
  assert.equal(list[1].items[0].baseline, null, 'a product no check has priced shows as not recorded');
  assert.deepEqual(list[2].items, []);
});

test('the admin API answers only with the admin token', async () => {
  const path = require('path');
  const handler = require(path.join(process.cwd(), '.test-build/pages/api/admin/price-alerts.js')).default;
  const saved = { ...process.env };
  process.env.ADMIN_TOKEN = 'secret';
  const out: { status: number; body: any } = { status: 0, body: null };
  const res = { setHeader() {}, status(c: number) { out.status = c; return res; }, json(b: unknown) { out.body = b; return res; } };
  try {
    await handler({ headers: {} }, res);
    assert.equal(out.status, 401);
    await handler({ headers: { 'x-admin-token': 'wrong!' } }, res);
    assert.equal(out.status, 401);
  } finally {
    process.env = saved;
  }
});
