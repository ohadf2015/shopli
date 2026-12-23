import test from 'node:test';
import assert from 'node:assert/strict';
import { agentCoupon, couponsMarkdown, isCheckedCode, isLiveCoupon, liveCoupons, orderCoupons } from '../lib/coupons';
import { COUPON_KINDS, pdpPromo, withCouponNote, type CheckedCoupon } from '../lib/coupon-view';
import { couponsForPage } from '../lib/coupon-topics';
import { checkedPromo } from '../lib/aliexpress';
import checks from '../lib/coupon-checks.json';

const NOW = new Date('2026-12-15T08:00:00Z');
const c = (over: Partial<CheckedCoupon> = {}): CheckedCoupon => ({
  code: 'INEEDIT30', country: 'IL', productId: '1005012293041719', title: 'סטרטר לרכב', titleEn: 'Car jump starter', kind: 'car', imageUrl: 'https://x/y.jpg',
  price: 330.05, off: 101.88, currency: 'ILS', minSpend: 169.8, stars: 4.9, sold30: 157, endsAt: '2026-12-31 23:59:59', checkedOn: '2026-12-14', ...over,
});

test('a code is live until a day before it ends, and for two weeks after its check', () => {
  assert.equal(isLiveCoupon(c(), NOW), true);
  assert.equal(isLiveCoupon(c({ endsAt: '2026-12-16 02:00:00' }), NOW), false);
  assert.equal(isLiveCoupon(c({ endsAt: '2027-03-01 00:00:00', checkedOn: '2026-11-30' }), NOW), false);
});

test('a code the API returns is dropped unless checkout in that country accepted it', () => {
  assert.equal(isCheckedCode('INEEDIT30', 'IL', NOW, [c()]), true);
  assert.equal(isCheckedCode('INEEDIT30', 'DE', NOW, [c()]), false);
  // Returned by the API for Israel with a shekel amount, refused at checkout there on 2026-12-14.
  const refused = { promo_code: 'U4DE24', code_value: 'On order over ILS 305.6 , get ILS 81.50 off', code_mini_spend: '305.6', code_quantity: '2000', code_availabletime_end: '2026-12-31 23:59:59' };
  assert.equal(checkedPromo(refused, 'IL', NOW), null);
});

test('the top of the list mixes kinds, biggest saving first', () => {
  const list = orderCoupons([c({ code: 'A', off: 100 }), c({ code: 'B', off: 90 }), c({ code: 'C', off: 20, kind: 'tech' }), c({ code: 'D', off: 10, kind: 'tech' })]);
  assert.deepEqual(list.map((x) => x.code), ['A', 'C', 'B', 'D']);
});

test('assistants get the saving, the terms and a tracked buy link', () => {
  const a = agentCoupon(c());
  assert.equal(a.priceWithCode, 228.17);
  assert.match(a.buyUrl!, /\/api\/go\?id=1005012293041719&src=agent/);
  assert.match(couponsMarkdown([c()]), /`INEEDIT30` \| ₪101\.88/);
  assert.doesNotMatch(couponsMarkdown([]), /\| --- \|/);
});

test('every stored code is complete and unique', () => {
  const list = checks as CheckedCoupon[];
  assert.equal(new Set(list.map((x) => `${x.country}:${x.code}`)).size, list.length);
  for (const x of list) {
    assert.ok(x.off > 0 && x.off < x.price, x.code);
    assert.ok(COUPON_KINDS.includes(x.kind), `${x.code}: ${x.kind}`);
    assert.ok(/[\u05d0-\u05ea]/.test(x.title) && x.imageUrl.startsWith('https://') && /^\d{10,}$/.test(x.productId), x.code);
    assert.ok(x.price >= x.minSpend, `${x.code}: the product does not reach the minimum`);
  }
  assert.ok(liveCoupons('DE', NOW).length === 0);
});

test('a guide shows only codes for its own topic, and only in Israel', () => {
  const all = [c(), c({ code: 'BUDS', titleEn: 'UGREEN Wireless Earbuds', kind: 'tech' })];
  assert.deepEqual(couponsForPage('il', 'best-wireless-earbuds-2026', NOW, all)?.coupons.map((x) => x.code), ['BUDS']);
  assert.equal(couponsForPage('il', 'pet-accessories-roundup', NOW, all), null);
  assert.equal(couponsForPage('us', 'best-wireless-earbuds-2026', NOW, all), null);
});

test('the coupon sentence survives the search result cut', () => {
  const d = withCouponNote('מילה '.repeat(60), 3);
  assert.ok(d.length <= 160 && d.endsWith('כולל 3 קודי קופון שנבדקו בישראל.'));
  assert.equal(withCouponNote('קצר', 0), 'קצר');
});

test('the product page chip says the saving and the order it needs', () => {
  const c = { code: 'X1', off: 40.75, minSpend: 169.8, endsAt: '2026-12-31 23:59:59' } as CheckedCoupon;
  assert.equal(pdpPromo(c)!.value, '₪40.75 הנחה בהזמנה מעל ₪169.80');
  assert.equal(pdpPromo({ ...c, minSpend: 0 })!.value, '₪40.75 הנחה');
  assert.equal(pdpPromo(null), null);
});
