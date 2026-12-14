import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headlineListing } from '../lib/compare-pick';

const l = (id: string, price: number) => ({ id, price });

test('the cheapest listing leads, but not one priced like a part', () => {
  assert.equal(headlineListing([l('a', 185.79), l('b', 46.39), l('c', 63.63), l('d', 193.49)])?.id, 'b');
  assert.equal(headlineListing([l('liner', 2.37), l('a', 73.39), l('b', 56.39), l('c', 81.49)])?.id, 'b');
});

test('nothing to lead with: no price is shown', () => {
  assert.equal(headlineListing([]), null);
  assert.equal(headlineListing(undefined), null);
  assert.equal(headlineListing([{ id: 'a', price: 0 }]), null);
});
