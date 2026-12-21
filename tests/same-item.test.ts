import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cheapestOf, listingKey } from '../lib/listing-id';
import { groupSameItem, recordedTwins, type Groupable } from '../lib/same-item';
import { mergeLive } from '../lib/search-results';

const PHOTO = 'https://ae01.alicdn.com/kf/pot.jpg';
const card = (id: string, price: number | null, over: Partial<Groupable> = {}) => ({ id, title: 'Moka Pot Classic Aluminium Coffee', price, currency: 'EUR', imageUrl: PHOTO, rating: 95, volume: 900, ...over });
const US = '3256810000000001';
const LOCAL = '1005010000000001'.replace(/.*/, String(Number(US) - 2 ** 51));

test('both numbers of a listing are one listing', () => {
  assert.equal(listingKey(US), LOCAL);
  assert.equal(listingKey(LOCAL), LOCAL);
  assert.deepEqual(groupSameItem([card(US, 10), card(LOCAL, 8)]).map((c) => [c.id, c.twins]), [[US, null]]);
});

test('an item sold by three stores is one card, shown by the clearly cheaper seller', () => {
  const [one, ...rest] = groupSameItem([card('1', 10), card('2', 7), card('3', 9.8)]);
  assert.equal(rest.length, 0);
  assert.equal(one.id, '2');
  assert.deepEqual(one.twins, { ids: ['1', '3'], low: 9.8, high: 10 });
  assert.equal(cheapestOf(one), 3);
});

test('a badly rated, a far cheaper or a barely cheaper seller does not take the card', () => {
  assert.equal(groupSameItem([card('1', 10), card('2', 7, { rating: 70 })])[0].id, '1');
  assert.equal(groupSameItem([card('1', 10), card('2', 3)])[0].id, '1');
  const barely = groupSameItem([card('1', 10), card('2', 9.8)])[0];
  assert.equal(barely.id, '1');
  assert.equal(cheapestOf(barely), 0, 'and it is not called the cheapest');
});

test('another size, currency or product is never counted as the same item', () => {
  const big = { title: 'Moka Pot Classic Aluminium Coffee 300ml' };
  const small = { title: 'Moka Pot Classic Aluminium Coffee 150ml' };
  assert.equal(groupSameItem([card('1', 10, big), card('2', 8, small)])[0].twins, null);
  assert.equal(groupSameItem([card('1', 10), card('2', 8, { currency: 'USD' })])[0].twins, null);
  assert.equal(groupSameItem([card('1', 10), card('2', 8, { title: 'Garden hose', imageUrl: 'https://ae01.alicdn.com/kf/hose.jpg' })]).length, 2);
  assert.equal(groupSameItem([card('1', 10, { title: 'Pot', originalTitle: big.title }), card('2', 8, { title: 'Pot', originalTitle: small.title })])[0].twins, null, 'the full title tells them apart');
});

test('a short name shared by two photos does not make one item', () => {
  const other = { imageUrl: 'https://ae01.alicdn.com/kf/other.jpg' };
  assert.equal(groupSameItem([card('1', 10, { title: 'מקציף חלב חשמלי' }), card('2', 8, { title: 'מקציף חלב חשמלי', ...other })])[0].twins, null);
  const long = 'Moka Pot Classic Aluminium Coffee Maker Stovetop';
  assert.equal(groupSameItem([card('1', 10, { title: long }), card('2', 8, { title: long, ...other })])[0].twins?.ids.length, 1);
});

test('two items with one short name keep their own cards', () => {
  const frother = (id: string, price: number, photo: string) => card(id, price, { title: 'Electric Milk Frother', imageUrl: `https://ae01.alicdn.com/kf/${photo}.jpg` });
  assert.equal(groupSameItem([frother('1', 5, 'a'), frother('2', 30, 'b')]).length, 2);
  const long = (id: string, price: number, photo: string) => ({ ...frother(id, price, photo), title: 'Electric Milk Frother Handheld Foam Maker Whisk' });
  assert.deepEqual(groupSameItem([long('1', 5, 'a'), long('2', 30, 'b'), long('3', 4.9, 'c')]).map((c) => c.id), ['1', '2'], 'a price that far apart is another item');
});

test('equal prices are not a cheapest, and a card with no price claims nothing', () => {
  assert.equal(cheapestOf(groupSameItem([card('1', 10), card('2', 10)])[0]), 0);
  assert.equal(cheapestOf(groupSameItem([card('1', null), card('2', 10)])[0]), 0);
});

test('our records add rivals with the same photo, never the listing itself', () => {
  const row = (product_id: string, price: number, title = 'Moka Pot Classic Aluminium Coffee') => ({ product_id, title, price, currency: 'EUR', image_url: PHOTO.replace('ae01.alicdn.com', 'ae-pic-a1.aliexpress-media.com') });
  const viewed = { ...card(LOCAL, 10), price: 10 };
  assert.deepEqual(recordedTwins(viewed, [row(US, 10), row('5', 8), row('6', 2), row('7', 9, 'Umbrella')]).map((r) => r.product_id), ['5']);
  assert.deepEqual(recordedTwins({ ...viewed, imageUrl: '' }, [row('5', 8)]), []);
});

test('a live answer with a cheaper listing of a shown item takes its card instead of adding one', () => {
  const live = groupSameItem([card('1', 10), card('2', 7), card('9', 5, { title: 'Umbrella', imageUrl: 'https://ae01.alicdn.com/kf/u.jpg' })]);
  const merged = mergeLive([card('1', 10)], { ok: true, gone: [], products: live });
  assert.deepEqual(merged.map((c) => c.id), ['2', '9']);
  const third = groupSameItem([card('1', 10), card('2', 9.9), card('3', 7)]);
  assert.deepEqual(mergeLive([card('1', 10), card('2', 9.9)], { ok: true, gone: [], products: third }).map((c) => c.id), ['3'], 'one new listing for two shown cards leaves one card');
  const both = mergeLive([card('1', 10), card('2', 7)], { ok: true, gone: [], products: live });
  assert.deepEqual(both.map((c) => c.id), ['1', '2', '9'], 'two cards already on screen both stay');
});
