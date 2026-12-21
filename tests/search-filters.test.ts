import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyFilters, filterChoices, FILTER_COPY, NO_FILTERS } from '../lib/search-filters';

const p = (price: number, kind = 'Kitchen', rating = 95) => ({ price, kind, rating });
const shelf = [p(3), p(6), p(9), p(14, 'Garden'), p(22, 'Garden', 80), p(60, 'Toys')];

test('every choice offered narrows the list and leaves something', () => {
  const c = filterChoices(shelf, NO_FILTERS);
  assert.deepEqual(c.kinds, ['Kitchen', 'Garden']);
  assert.ok(c.prices.length > 0 && c.top);
  for (const f of [...c.prices.map((under) => ({ under })), ...c.kinds.map((kind) => ({ kind })), { top: true }]) {
    const n = applyFilters(shelf, { ...NO_FILTERS, ...f }).length;
    assert.ok(n > 0 && n < shelf.length, JSON.stringify(f));
  }
});

test('alike products offer nothing to filter by', () => {
  assert.deepEqual(filterChoices([p(5), p(5)], NO_FILTERS), { kinds: [], prices: [], top: false });
  assert.deepEqual(filterChoices([], NO_FILTERS), { kinds: [], prices: [], top: false });
});

test('a filter in use stays on screen when new results change the choices', () => {
  const c = filterChoices([p(5), p(5)], { kind: 'Garden', under: 20, top: true });
  assert.deepEqual(c, { kinds: ['Garden'], prices: [20], top: true });
});

test('filters add up, and a product without a price is not "up to" anything', () => {
  assert.deepEqual(applyFilters(shelf, { kind: 'Garden', under: 25, top: true }).map((x) => x.price), [14]);
  assert.deepEqual(applyFilters([p(0)], { ...NO_FILTERS, under: 5 }), []);
});

test('all seven languages have the filter text', () => {
  assert.equal(Object.keys(FILTER_COPY).length, 7);
  for (const c of Object.values(FILTER_COPY)) assert.ok(c.under.includes('{p}') && c.shown.includes('{n}') && c.shown.includes('{m}'));
});
