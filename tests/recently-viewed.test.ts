import { test } from 'node:test';
import assert from 'node:assert/strict';
import { becauseRail, becauseSource, personalOrder, readViewed, type ViewedItem } from '../lib/recently-viewed';

const v = (id: string, category = 'gadgets'): ViewedItem => ({ id, title: id, price: 1, imageUrl: '', category, at: 0 });
const c = (productId: string, category: string) => ({ productId, category });
const none = { ids: [], categories: {} };

test('because-viewed mixes in one pick from outside the similar set and skips what was seen or hidden', () => {
  const viewed = [v('a'), v('b')];
  const similar = [c('a', 'gadgets'), c('s1', 'gadgets'), c('s2', 'cables'), c('s3', 'gadgets'), c('s4', 'gadgets'), c('hidden', 'gadgets')];
  const pool = [c('b', 'gadgets'), c('p1', 'gadgets'), c('p2', 'kitchen')];
  const nfm = { ids: ['hidden'], categories: { cables: 1 } };
  const rail = becauseRail(viewed[0], viewed, similar, pool, nfm, 8);
  assert.deepEqual(rail.map((r) => [r.productId, r.kind]), [
    ['s1', 'similar'],
    ['s3', 'similar'],
    ['s4', 'similar'],
    ['p2', 'diversity'],
    ['s2', 'similar'],
  ]);
});

test('no similar results, or a hidden source, means no rail', () => {
  assert.deepEqual(becauseRail(v('a'), [v('a')], [], [c('p', 'x')], none, 8), []);
  assert.deepEqual(becauseRail(v('a'), [v('a')], [c('s', 'x')], [], { ids: ['a'], categories: {} }, 8), []);
  assert.equal(becauseSource([v('a'), v('b')], { ids: ['a'], categories: {} })!.id, 'b');
});

test('down-weighted categories go last but keep their order', () => {
  const out = personalOrder([c('1', 'x'), c('2', 'y'), c('3', 'x'), c('4', 'z')], new Set(), { ids: [], categories: { x: 2, y: 1 } });
  assert.deepEqual(out.map((o) => o.productId), ['4', '2', '1', '3']);
});

test('old or tampered recently-viewed entries are dropped instead of crashing the homepage', () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) };
  store.set('shopli_recent_eu', JSON.stringify([v('ok'), { id: 'x', title: 'no price' }, { id: 'y', title: 't', price: '9', imageUrl: '', category: '' }, null, 7]));
  assert.deepEqual(readViewed('eu').map((i) => i.id), ['ok']);
  store.set('shopli_recent_eu', '{"not":"a list"}');
  assert.deepEqual(readViewed('eu'), []);
  delete (globalThis as any).localStorage;
});
