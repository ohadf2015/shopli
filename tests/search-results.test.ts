import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { rateLimiter } from '../lib/rate-limit';
import type { CatalogueRow } from '../lib/recommend';
import { productDocs, staticPages } from '../lib/search-catalogue';
import { isPastedLink, mergeLive, searchKey } from '../lib/search-results';
import { buildIndex, searchIndex } from '../lib/search-text';

const now = Date.parse('2026-12-15T12:00:00Z');
const row = (product_id: string, title: string, over: Partial<CatalogueRow> = {}): CatalogueRow => ({
  product_id,
  title,
  price: 20,
  currency: 'USD',
  image_url: 'https://ae01.alicdn.com/kf/a.jpg',
  product_type: '',
  category_path: 'Home Appliances > Kitchen',
  volume: 900,
  rating: 96,
  updated_at: new Date(now - 3600_000).toISOString(),
  ...over,
});

test('live answers never move, repeat or rename a card on screen', () => {
  const shown = [
    { id: 'a', title: 'Our title', price: 10 },
    { id: 'b', title: 'B', price: 11 },
    { id: 'c', title: 'C', price: 12 },
  ];
  const live = { ok: true, gone: ['b'], products: [{ id: 'd', title: 'D', price: 5 }, { id: 'c', title: 'C', price: 9 }, { id: 'a', title: 'Other', price: 8 }, { id: 'd', title: 'D', price: 5 }] };
  assert.deepEqual(mergeLive(shown, live), [
    { id: 'a', title: 'Our title', price: 8 },
    { id: 'd', title: 'D', price: 5 },
    { id: 'c', title: 'C', price: 9 },
  ], 'the ended listing gives its place to the new one');
  assert.deepEqual(mergeLive(shown, { ok: false, gone: [], products: [] }), shown, 'a failed answer changes nothing');
});

test('a price is shown only when it is recent and in the region currency', () => {
  const docs = productDocs([row('1', 'Air fryer'), row('2', 'Air fryer old', { updated_at: new Date(now - 40 * 3600_000).toISOString() }), row('3', 'Air fryer euro', { currency: 'EUR' }), row('4', 'Air fryer bad', { rating: 40 })], 'USD', { now });
  assert.deepEqual(docs.map((d) => [d.hit.id, d.hit.price]), [['1', 20], ['2', null], ['3', null]]);
});

test('an Israeli product is found by its Hebrew title, its AliExpress title and its English one', () => {
  const docs = productDocs([row('1', 'סיר טיגון אוויר', { currency: 'ILS' })], 'ILS', { now, hebrew: new Map([['1', 'טיגון ללא שמן 5 ליטר']]), english: new Map([['1', { title: 'Digital Air Fryer 5L', path: 'Home Appliances > Kitchen Appliances' }]]) });
  const ix = buildIndex(docs);
  for (const q of ['ללא שמן', 'אוויר', 'airfryr', 'טיגו']) assert.equal(searchIndex(ix, q).length, 1, q);
  assert.equal(docs[0].hit.title, 'טיגון ללא שמן 5 ליטר');
});

test('pages are suggested only in the language of the region', () => {
  const posts = [{ slug: 'gloves', title: { en: 'Best heated gloves' }, keywords: ['hand warmers'] }];
  assert.ok(staticPages('us', posts).some((p) => p.hit.href === '/us/blog/gloves'));
  assert.ok(!staticPages('il', posts).some((p) => p.hit.kind === 'guide'));
});

test('one address gets its burst, then its rate; others are not affected', () => {
  const allow = rateLimiter(3, 1);
  assert.deepEqual([0, 0, 0, 0, 1000, 1000].map((t) => allow('a', t)), [true, true, true, false, true, false]);
  assert.equal(allow('b', 0), true);
});

test('links and item numbers are not suggested for, and one search has one key', () => {
  for (const q of ['https://a.aliexpress.com/_abc', 'www.aliexpress.com/item/1', '1005006123456789']) assert.ok(isPastedLink(q), q);
  for (const q of ['usb c 100w', 'סט 4 חלקים']) assert.ok(!isPastedLink(q), q);
  assert.equal(searchKey('  Air   FRYER '), 'air fryer');
});

test('analytics sends the length of a search, never its words', () => {
  const src = readFileSync(join(process.cwd(), 'lib/analytics.ts'), 'utf8');
  assert.match(src, /page_type !== 'search'\) ctx\.page_title/);
  for (const f of ['components/SearchBox.tsx', 'components/SearchPanel.tsx', 'components/SearchResults.tsx']) {
    const calls = readFileSync(join(process.cwd(), f), 'utf8').match(/track\w+\(\{[\s\S]*?\}\)/g) || [];
    assert.ok(calls.length, f);
    for (const c of calls) assert.doesNotMatch(c.replace(/query_length: \w+\.length/g, ''), /\bq\b|query|text|title/, f);
  }
});
