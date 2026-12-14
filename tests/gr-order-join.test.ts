import test from 'node:test';
import assert from 'node:assert/strict';
import { parseClick } from '../lib/click-log';
import { orderEvent } from '../lib/affiliate-orders';
import { serverEventBodies } from '../lib/offsite-click';

const row = {
  sub_order_id: '9', status: 'Payment Completed', product_id: '1', currency: 'EUR', paid_cents: 3000,
  commission_paid_cents: 270, commission_finished_cents: null, ship_to_country: 'FR', created_at: '2026-12-08T10:00:00Z',
  click_path: '/fr/product/1', click_placement: 'pdp_sticky', click_session_id: 'sess-0001', click_distinct_id: 'ph-visitor-1',
  click_gr_id: 'mj3k-abcd1234',
} as any;

test('a buy click keeps the Growth Radar visitor id', () => {
  const c = parseClick({ product_id: '1005001234567', path: '/eu', gr_id: 'mj3k-abcd1234' }, 'Mozilla/5.0', 'FR');
  assert.equal(c?.grId, 'mj3k-abcd1234');
  assert.equal(parseClick({ product_id: '1005001234567', gr_id: '<x>' }, 'Mozilla/5.0', 'FR')?.grId, undefined);
});

test('the Growth Radar copy of a sale goes to the visitor Growth Radar saw, PostHog keeps its own', () => {
  const { growthRadar, posthog } = serverEventBodies([orderEvent(row)]);
  assert.equal(growthRadar.batch[0].distinct_id, 'mj3k-abcd1234');
  assert.equal(posthog.batch[0].distinct_id, 'ph-visitor-1');
});

test('a same-country guess never borrows a visitor id', () => {
  const e = orderEvent({ ...row, click_placement: 'same_country' });
  assert.equal(e.grDistinctId, undefined);
  assert.equal(serverEventBodies([e]).growthRadar.batch[0].distinct_id, 'order-9');
});
