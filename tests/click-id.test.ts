import test from 'node:test';
import assert from 'node:assert/strict';
import { markLink, readMark } from '../lib/click-id';
import { attributeOrders, mapOrder } from '../lib/affiliate-orders';

const NOW = Date.parse('2026-12-24T20:00:00Z');
const LINK = 'https://s.click.aliexpress.com/s/abc?aff_fcid=1';
const order = (over: any) => mapOrder({ sub_order_id: '1', order_id: '91', product_id: '1005000000000002', created_time: '2026-12-24 12:10:00', ship_to_country: 'US', order_status: 'Payment Completed', ...over })!;

test('a mark survives the trip in either shape AliExpress may send', () => {
  const url = new URL(markLink(LINK, '1005000000000001', 'us', NOW));
  assert.equal(url.searchParams.get('aff_fcid'), '1');
  const back = { af: url.searchParams.get('af'), dp: url.searchParams.get('dp') };
  const want = { productId: '1005000000000001', at: '2026-12-24T20:00:00.000Z', region: 'us' };
  assert.deepEqual(readMark(back), want);
  assert.deepEqual(readMark(JSON.stringify(back)), want);
  for (const none of [undefined, '', '{}', {}, { dp: 'fish' }]) assert.equal(readMark(none), null);
});

test('a link we cannot mark still leaves unchanged', () => {
  assert.equal(markLink(LINK, null, 'us', NOW), LINK);
  assert.equal(markLink('nope', '1005000000000001', 'us', NOW), 'nope');
});

test('a marked order names its click even for another product, ahead of a same-country guess', () => {
  const dp = new URL(markLink(LINK, '1005000000000001', 'us', NOW)).searchParams.get('dp');
  const guess = { productId: '1005000000000009', at: '2026-12-24T20:05:00Z', path: '/us/product/1005000000000009', placement: 'pdp_main', country: 'US' };
  const mine = { productId: '1005000000000001', at: '2026-12-24T20:00:03Z', path: '/us/product/1005000000000001', placement: 'pdp_sticky', country: 'US' };
  const o = order({ custom_parameters: JSON.stringify({ af: 'us', dp }) });
  assert.deepEqual(attributeOrders([o], [guess, mine]).get('1'), mine);
  assert.equal(attributeOrders([o], [guess]).get('1')?.path, '/us/product/1005000000000001');
  assert.equal(attributeOrders([order({ custom_parameters: '{}' })], [guess]).get('1')?.placement, 'same_country');
});
