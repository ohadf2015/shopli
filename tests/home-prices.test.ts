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

import { honestDrop } from '../lib/home-props';

const drop = (price: number, usual: number, badge = '−10%') =>
  ({ productId: 'x', title: 'x', imageUrl: '', price, why: '', badge, tone: 'drop', stars: 0, usual }) as any;

test('a drop card whose live price sits above its usual price is dropped', () => {
  assert.equal(honestDrop(drop(2.32, 2.3)), null);
});

test('a drop card measures its badge against the live price', () => {
  assert.equal(honestDrop(drop(3.98, 5.61, '−14%'))?.badge, '−29%');
});

test('a drop under the minimum is dropped, cards that are not drops pass through', () => {
  assert.equal(honestDrop(drop(9.5, 10)), null);
  const hot = { ...drop(5, 10), tone: 'hot', badge: 'Best seller' };
  assert.equal(honestDrop(hot), hot);
});

test('a lookup past the deadline is handed to the platform to finish after the response', async () => {
  const context = Symbol.for('@vercel/request-context');
  const kept: Promise<unknown>[] = [];
  (globalThis as any)[context] = { get: () => ({ waitUntil: (p: Promise<unknown>) => kept.push(p) }) };
  try {
    let finished = false;
    await pricedLikeProductPage('il', cards, (id) => (id === 'f' ? wait(60, 9).then((n) => { finished = true; return n; }) : wait(1, 5)), 20);
    assert.equal(finished, false);
    assert.equal(kept.length, 1);
    await kept[0];
    assert.equal(finished, true);
  } finally {
    delete (globalThis as any)[context];
  }
});
