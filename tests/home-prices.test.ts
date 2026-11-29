import test from 'node:test';
import assert from 'node:assert/strict';
import { pricedLikeProductPage } from '../lib/home-props';

const card = (id: string) => ({ productId: id, title: id, imageUrl: '', price: 1, why: '', badge: '', tone: 'hot', stars: 0 }) as any;
const cards = ['a', 'b', 'c', 'd', 'e', 'f'].map(card);
const wait = (ms: number, v?: number) => new Promise<number | undefined>((r) => setTimeout(() => r(v), ms));

test('slow lookups drop only their own cards and the page still counts as checked', async () => {
  const r = await pricedLikeProductPage('il', cards, (id) => (id === 'f' ? wait(200, 9) : wait(1, 5)), 50);
  assert.deepEqual(r.verified, [true, true, true, true, true, false]);
  assert.equal(r.checked, true);
  assert.equal(r.cards[0].price, 5);
});

test('too few verified prices leaves the page unchecked', async () => {
  const r = await pricedLikeProductPage('il', cards, () => wait(200, 9), 30);
  assert.equal(r.checked, false);
  assert.ok(r.verified.every((v) => !v));
});

test('every lookup failing stays unchecked', async () => {
  const r = await pricedLikeProductPage('il', cards, () => Promise.reject(new Error('down')), 30);
  assert.equal(r.checked, false);
});
