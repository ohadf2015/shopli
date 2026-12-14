import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listedCollections } from '../lib/collection-content';
import { getAllCollections } from '../lib/collections';

test('the sitemap lists a collection with a guide or searches, and nothing else', () => {
  const slugs = listedCollections([{ slug: 'home-gym' }, { slug: 'searched', keywords: ['x'] }, { slug: 'bare' }, { slug: 'none', keywords: [] }]).map((c) => c.slug);
  assert.deepEqual(slugs, ['home-gym', 'searched']);
  assert.ok(listedCollections(getAllCollections()).length >= 83);
});

test('the sitemap never searches AliExpress for products, and a failed read is not cached for long', () => {
  const src = readFileSync('pages/sitemap.xml.tsx', 'utf8');
  assert.doesNotMatch(src, /searchCollection|getProductsByIds/);
  assert.match(src, /cacheIfNotEmpty\(res, promos\.length > 0 && trendLive\.length > 0 && products\.length > 0,/);
});
