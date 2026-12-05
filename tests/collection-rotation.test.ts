import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectionsForSweep, keywordForDay, dayNumber } from '../lib/collection-rotation';

const all = Array.from({ length: 30 }, (_, i) => ({ slug: `c${i}`, keywords: ['a', 'b', 'c'] }));
const day = (n: number) => new Date(Date.UTC(2026, 11, n));

test('the keyword advances one step a day and wraps', () => {
  const seen = [0, 1, 2, 3].map((n) => keywordForDay(['a', 'b', 'c'], dayNumber(day(1)) + n));
  assert.equal(new Set(seen.slice(0, 3)).size, 3);
  assert.equal(seen[0], seen[3]);
});

test('IL sweeps every collection', () => {
  assert.equal(collectionsForSweep(all, 0, day(5), null).length, 30);
});

test('other regions take 10 a day and cover the whole list within 3 days', () => {
  const covered = new Set<string>();
  for (let d = 0; d < 3; d++) {
    const picks = collectionsForSweep(all, 2, day(5 + d), 10);
    assert.equal(picks.length, 10);
    picks.forEach((p) => covered.add(p.coll.slug));
  }
  assert.equal(covered.size, 30);
});

test('collections without keywords are never swept', () => {
  assert.equal(collectionsForSweep([{ slug: 'x' }, { slug: 'y', keywords: [] }], 0, day(5), null).length, 0);
});
