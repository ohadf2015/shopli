import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookAgain, moveOf, SAVED_COPY, VISIT_MS } from '../lib/saved-prices';
import { BASKET_COPY } from '../lib/basket';

const T = Date.UTC(2026, 11, 1);

test('the first look claims nothing, the next visit shows the move, and a reload keeps it', () => {
  const first = lookAgain(undefined, 10, T);
  assert.equal(moveOf(first), null);
  const second = lookAgain(first, 9, T + 3 * VISIT_MS);
  assert.deepEqual(moveOf(second), { pct: -10, since: T });
  assert.deepEqual(moveOf(lookAgain(second, 9, T + 3 * VISIT_MS + 60_000)), { pct: -10, since: T });
  assert.equal(moveOf(lookAgain(second, 9, T + 6 * VISIT_MS)), null, 'the visit after compares with the newer price');
});

test('a rise is shown too, and exchange-rate jitter is not', () => {
  const at = (price: number) => moveOf(lookAgain(lookAgain(undefined, 10, T), price, T + VISIT_MS));
  assert.equal(at(12)?.pct, 20);
  assert.equal(at(9.85), null);
});

test('every language of the saved list has these lines', () => {
  assert.deepEqual(Object.keys(SAVED_COPY).sort(), Object.keys(BASKET_COPY).sort());
});
