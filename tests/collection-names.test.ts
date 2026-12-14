import test from 'node:test';
import assert from 'node:assert/strict';
import { COLLECTIONS } from '../lib/collections';
import { COLLECTION_NAMES } from '../lib/collection-names';

test('every collection has a name in every site language', () => {
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it', 'ru']) {
    const missing = COLLECTIONS.filter((c) => !(c.name || c.tag || {})[lang]).map((c) => c.slug);
    assert.deepEqual(missing, [], `${lang} names missing`);
  }
});

test('the name table only covers real collections', () => {
  const slugs = new Set(COLLECTIONS.map((c) => c.slug));
  assert.deepEqual(Object.keys(COLLECTION_NAMES).filter((s) => !slugs.has(s)), []);
});
