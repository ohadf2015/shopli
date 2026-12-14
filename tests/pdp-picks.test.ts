import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pdpPicksFromCatalogue, type CatalogueRow, type Recommendation } from '../lib/recommend';
import { nextSurprise, personalize, pickCard, type PickCard } from '../lib/pdp-picks';
import type { ViewedItem } from '../lib/recently-viewed';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const fresh = new Date(NOW - 3600_000).toISOString();

function row(id: string, title: string, over: Partial<CatalogueRow> = {}): CatalogueRow {
  return {
    product_id: id,
    title,
    price: 20,
    currency: 'USD',
    image_url: 'https://img/x.jpg',
    product_type: 'Coffee Ritual',
    category_path: '',
    volume: 3000,
    rating: 96,
    updated_at: fresh,
    ...over,
  };
}

const seed = { id: '1', title: 'Manual coffee grinder stainless burr', price: 50, currency: 'USD', theme: 'Coffee Ritual' };

test('other versions of the item go to "instead", different items from its set to "with"', () => {
  const catalogue = [
    row('1', seed.title, { price: 50 }),
    row('2', 'Hand coffee grinder ceramic burr portable', { price: 30 }),
    row('3', 'Digital coffee scale with timer', { volume: 9000 }),
    row('4', 'Gooseneck pour over kettle', { volume: 5000 }),
    row('5', 'Phone holder car mount', { product_type: 'Car', volume: 20000 }),
    row('6', 'Silicone dog bowl', { product_type: 'Pet', volume: 15000 }),
  ];
  const p = pdpPicksFromCatalogue(seed, catalogue, { now: NOW });
  assert.deepEqual(p.instead.map((r) => r.productId), ['2']);
  assert.deepEqual(p.with.map((r) => r.productId), ['3', '4']);
  assert.deepEqual(new Set(p.surprise.map((r) => r.productId)), new Set(['5', '6']));
});

test('a broad or missing set gives no "with" row from the collection alone', () => {
  const catalogue = [row('3', 'Digital coffee scale with timer'), row('4', 'Gooseneck pour over kettle')];
  const p = pdpPicksFromCatalogue({ ...seed, theme: '' }, catalogue, { now: NOW });
  assert.equal(p.with.length, 0);
});

test('the "with" row keeps one of each kind of item', () => {
  const catalogue = [
    row('3', 'Gooseneck pour over kettle black', { volume: 9000 }),
    row('4', 'Gooseneck pour over kettle white', { volume: 8000 }),
    row('5', 'Paper coffee filters cone'),
  ];
  const p = pdpPicksFromCatalogue(seed, catalogue, { now: NOW });
  assert.deepEqual(p.with.map((r) => r.productId), ['3', '5']);
});

const rec = (over: Partial<Recommendation> = {}): Recommendation => ({
  productId: '9',
  title: 'x',
  imageUrl: '',
  currency: 'USD',
  price: 30,
  rating: 96,
  volume: 1200,
  category: 'Coffee Ritual',
  ...over,
});

test('a cheaper version says by how much; otherwise the order count; never a made-up line', () => {
  const src = { price: 50, currency: 'USD' };
  assert.equal(pickCard(rec(), src, '$', 'en', 'instead')?.why, '$20.00 less');
  assert.equal(pickCard(rec({ price: 60 }), src, '$', 'en', 'instead')?.why, '1,200+ orders');
  assert.equal(pickCard(rec(), src, '$', 'en', 'with')?.why, '1,200+ orders');
  assert.equal(pickCard(rec({ volume: 10 }), src, '$', 'en', 'with')?.why, '');
  assert.equal(pickCard(rec({ currency: 'EUR' }), src, '€', 'en', 'instead')?.reason, 'orders');
  assert.equal(pickCard(rec({ price: null }), src, '$', 'en', 'with'), null);
});

const card = (id: string, title: string, category = 'Kitchen', price = 20): PickCard => ({
  productId: id,
  title,
  imageUrl: '',
  price,
  category,
  stars: 4.8,
  why: '',
  reason: 'none',
});
const viewed = (id: string, title: string, category = 'Other', price = 20): ViewedItem => ({ id, title, price, imageUrl: '', category, at: 0 });

test('picks near what this visitor looked at move up; hidden ones go or sink', () => {
  const cards = [card('a', 'Paper filters'), card('b', 'Milk frother whisk'), card('c', 'Bamboo tray', 'Desk')];
  const seen = [viewed('1', 'Grinder'), viewed('x', 'Electric milk frother handheld')];
  assert.deepEqual(personalize(cards, seen, { ids: [], categories: {} }, '1').map((c) => c.productId), ['b', 'a', 'c']);
  assert.deepEqual(personalize(cards, [], { ids: ['a'], categories: { Kitchen: 1 } }, '1').map((c) => c.productId), ['c', 'b']);
});

test('the surprise never repeats until the pool runs out, and skips hidden categories', () => {
  const pool = [card('a', 'Lamp', 'Lighting'), card('b', 'Dog toy', 'Pet'), card('c', 'Plant pot', 'Garden')];
  const none = { ids: [], categories: {} };
  const first = nextSurprise(pool, [], [], none, '1', 0)!;
  const second = nextSurprise(pool, [first.productId], [], none, '1', 0)!;
  assert.notEqual(first.productId, second.productId);
  assert.equal(nextSurprise(pool, [], [], { ids: [], categories: { Lighting: 1, Pet: 1 } }, '1', 0.99)!.productId, 'c');
  const again = nextSurprise(pool, ['a', 'b', 'c'], [], none, '1', 0)!;
  assert.notEqual(again.productId, 'c');
});
