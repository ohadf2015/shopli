import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePromoCode } from '../lib/aliexpress';

// Shape of a live promo_code_info from 2026-11-29.
const info = {
  code_campaigntype: '1',
  code_availabletime_end: '2026-12-26 22:59:59',
  code_quantity: '19998',
  code_availabletime_start: '2026-03-27 04:15:00',
  code_value: 'On order over USD 5.0 , get USD 5.00 off',
  promo_code: 'APRILBR5',
  code_mini_spend: '5.0',
};

test('a live seller code is kept with its terms', () => {
  assert.deepEqual(parsePromoCode(info, new Date('2026-11-29T12:00:00Z')), {
    code: 'APRILBR5',
    value: 'On order over USD 5.0 , get USD 5.00 off',
    minSpend: 5,
    endsAt: '2026-12-26 22:59:59',
  });
});

test('expired, last-day, used-up or missing codes are dropped', () => {
  assert.equal(parsePromoCode(info, new Date('2026-12-27T00:00:00Z')), null);
  assert.equal(parsePromoCode(info, new Date('2026-12-26T12:00:00Z')), null);
  assert.equal(parsePromoCode({ ...info, code_quantity: '0' }, new Date('2026-11-29T00:00:00Z')), null);
  assert.equal(parsePromoCode(undefined), null);
  assert.equal(parsePromoCode({ ...info, promo_code: '' }), null);
});
