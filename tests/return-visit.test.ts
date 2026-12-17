import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awayFor, parseOut, returnCards, returnShown, MIN_AWAY_MS, MAX_AWAY_MS } from '../lib/return-visit';
import { PICKS_COPY } from '../lib/pdp-picks';

test('the return section shows only for the same product, after a real look and within half an hour', () => {
  const out = { pid: '1', t: 1_000_000 };
  assert.equal(awayFor(out, '2', out.t + 60_000), null);
  assert.equal(awayFor(out, '1', out.t + MIN_AWAY_MS - 1), null);
  assert.equal(awayFor(out, '1', out.t + 60_000), 60_000);
  assert.equal(awayFor(out, '1', out.t + MAX_AWAY_MS + 1), null);
  assert.equal(awayFor(null, '1', out.t), null);
});

test('stored click survives only in its own shape', () => {
  assert.deepEqual(parseOut('{"pid":"9","t":5}'), { pid: '9', t: 5 });
  assert.equal(parseOut('{"pid":9}'), null);
  assert.equal(parseOut('nope'), null);
  assert.equal(parseOut(null), null);
});

test('alternatives are the same kind of thing, cheapest first, three at most', () => {
  const r = returnCards([
    { price: 9, overlap: 0.4 },
    { price: 3, overlap: 0.3 },
    { price: 1, overlap: 0.2 },
    { price: 7, overlap: 0.25 },
    { price: 8, overlap: 0.5 },
    { price: 2 },
  ]);
  assert.deepEqual(r.map((c) => c.price), [3, 7, 8]);
});

test('every language has the return copy', () => {
  for (const [lang, c] of Object.entries(PICKS_COPY)) {
    assert.ok(c.back && c.backLine && c.hide, lang);
  }
});

test('the return section stays closed with fewer than two same-kind listings', () => {
  assert.deepEqual(returnShown([{ price: 5, overlap: 0.4 }, { price: 4, overlap: 0.1 }], 2, 'en'), []);
  assert.equal(returnShown([{ price: 5, overlap: 0.4 }, { price: 4, overlap: 0.3 }], 2, 'en').length, 2);
});

test('on Hebrew pages an alternative must also share the category', () => {
  const cards = [
    { price: 85, overlap: 0.5, samePath: true },
    { price: 54, overlap: 0.5, samePath: false },
    { price: 49, overlap: 0.4, samePath: false },
  ];
  assert.deepEqual(returnShown(cards, 2, 'he'), []);
  assert.equal(returnShown(cards, 2, 'en').length, 3);
});
