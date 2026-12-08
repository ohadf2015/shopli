import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f: string) => readFileSync(f, 'utf8');

test('the sitemap lists product pages only through the index policy', () => {
  const src = read('pages/sitemap.xml.tsx');
  assert.match(src, /listIndexableProductPages/);
  assert.doesNotMatch(src, /listDemandPages|listCataloguePages/);
  // Search-result ids no longer create product URLs on their own.
  assert.doesNotMatch(src, /allProductIds/);
});

test('the product page hands the decision to the head: noindex, or a canonical on the better sibling', () => {
  const src = read('pages/[region]/product/[id].tsx');
  assert.match(src, /pageIndexDecision\(/);
  assert.match(src, /noindex=\{indexing\.noindex\}/);
  assert.match(src, /indexing\.canonicalId/);
});

test('the collection page uses the focus copy only when there is no hand-written guide', () => {
  const src = read('pages/[region]/collection/[collection].tsx');
  assert.match(src, /!content && focusTitle\(/);
  assert.match(src, /!content && focusDescription\(/);
});
