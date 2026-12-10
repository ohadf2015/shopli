import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ttlMemo } from '../lib/memo';

test('a memo entry lives until its own deadline and the oldest goes first past the cap', () => {
  const m = ttlMemo<string>(1000, 2);
  m.set('a', 'A', 0);
  assert.equal(m.get('a', 999), 'A');
  assert.equal(m.get('a', 1000), undefined);
  m.set('b', 'B', 0, 5000);
  m.set('c', 'C', 0);
  m.set('d', 'D', 0);
  assert.equal(m.get('b', 10), undefined);
  assert.equal(m.get('d', 10), 'D');
});

test('a caller changing what it got does not change the held copy', () => {
  const m = ttlMemo<{ n: number[] }>(1000);
  const v = { n: [1] };
  m.set('k', v, 0);
  v.n.push(2);
  m.get('k', 1)!.n.push(3);
  assert.deepEqual(m.get('k', 1), { n: [1] });
});

test('an entry without a usable deadline is not held', () => {
  const m = ttlMemo<string>(1000);
  m.set('k', 'v', 0, Number('not a time'));
  assert.equal(m.get('k', 1), undefined);
});
