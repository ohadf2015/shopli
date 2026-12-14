import test from 'node:test';
import assert from 'node:assert/strict';
import { rankByQuery } from '../lib/search-rank';

test('the product searched for outranks a best-selling accessory', () => {
  const ranked = rankByQuery(
    [
      { title: 'USB C Cable 3A Fast Charging Cord for Phone' },
      { title: 'Type C Cable for Samsung Power Bank Charger' },
      { title: 'Power Bank 20000mAh Portable Charger' },
    ],
    'power bank',
  );
  assert.equal(ranked[0].title, 'Power Bank 20000mAh Portable Charger');
  assert.equal(ranked[2].title, 'USB C Cable 3A Fast Charging Cord for Phone');
});

test('keeps sales order when titles cannot be matched (Hebrew titles, English query)', () => {
  const items = [{ title: 'מטען נייד' }, { title: 'כבל' }];
  assert.deepEqual(rankByQuery(items, 'power bank'), items);
});

const CAR = 'Automobiles, Parts & Accessories';
const HOME = 'Home & Garden';
const WOMEN = "Women's Clothing";

test('a garment search puts clothing before the same word on car, towel and pet items', () => {
  for (const [q, junk, garment] of [
    ['hoodie', 'Gear Shift Mini Hoodie Cover Universal Car', "HH Autumn Winter Women's Zipper Hoodie Coat"],
    ['hoodies for women', 'Cooling Hoodies Towel Evaporative', 'Women Letter Embroidery Fleece Cropped Hoodies'],
    ['jacket', 'Jacket Coffee Cup Sleeve', 'Windproof Softshell Zip Jacket'],
    ['dress', 'Dress Doll Outfit Miniature', 'Summer Floral Long Dress'],
  ]) {
    const ranked = rankByQuery([{ title: junk, category: CAR }, { title: `Pet Dog ${junk}`, category: HOME }, { title: garment, category: WOMEN }], q);
    assert.equal(ranked[0].title, garment, q);
    assert.equal(ranked.length, 3, 'ranking never drops a listing');
  }
});

test('an accessory for the thing searched for goes after the thing', () => {
  const ranked = rankByQuery([{ title: 'Sunglasses Case Hard Shell' }, { title: 'Polarized Retro Sunglasses Men' }], 'sunglasses');
  assert.equal(ranked[0].title, 'Polarized Retro Sunglasses Men');
});

test('a describing word does not push down a real match', () => {
  for (const [q, first, second] of [
    ['dog hoodie', 'Pet Dog Hoodie Winter Coat', "Women's Zipper Hoodie"],
    ['sunglasses', 'Cat Eye Sunglasses', 'Vintage Sunglasses'],
    ['phone holder', 'Car Phone Holder', 'Desk Phone Holder'],
    ['phone stand', 'Phone Stand Holder Foldable', 'Phone Stand Aluminium'],
    ['storage box', 'Toy Storage Box', 'Clothes Storage Box'],
    ['beach towels', 'Beach Towels Quick Dry', 'Beach Towels Cotton'],
  ]) {
    assert.equal(rankByQuery([{ title: first, category: HOME }, { title: second, category: HOME }], q)[0].title, first, q);
  }
});
