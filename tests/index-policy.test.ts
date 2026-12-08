import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SITEMAP_MIN_READINGS,
  compareBest,
  decideIndexing,
  familyIndex,
  inSitemap,
  isThin,
  normalizeTitle,
  pageIndexDecision,
  selectSitemapProducts,
  type IndexRow,
} from '../lib/index-policy';
import { MIN_READINGS } from '../lib/verdict';
import { QUALITY_MIN_RATE, QUALITY_MIN_VOLUME } from '../lib/quality';

const row = (over: Partial<IndexRow> & { id: string }): IndexRow => ({
  region: 'de',
  title: `Item ${over.id}`,
  price: 9.5,
  rating: 95,
  volume: 1000,
  imageUrl: `https://img/${over.id}.jpg`,
  readings: 10,
  ...over,
});

test('the sitemap threshold is the one the price verdict uses', () => {
  assert.equal(SITEMAP_MIN_READINGS, MIN_READINGS);
});

test('normalising a title ignores case, punctuation and spacing but keeps every script', () => {
  assert.equal(normalizeTitle('  5PCs  Keks-Form, Edelstahl! '), '5pcs keks form edelstahl');
  assert.equal(normalizeTitle('מסכת פנים (חימר) 3 יח׳'), 'מסכת פנים חימר 3 יח');
  assert.equal(normalizeTitle('!!!'), '');
});

test('a page with no price, or no rating and no orders, or under the quality floor is thin', () => {
  assert.equal(isThin(row({ id: 'a' })), false);
  assert.equal(isThin(row({ id: 'a', price: 0 })), true);
  assert.equal(isThin(row({ id: 'a', rating: 0, volume: 0 })), true);
  // One of the two is enough.
  assert.equal(isThin(row({ id: 'a', rating: 0, volume: 500 })), false);
  assert.equal(isThin(row({ id: 'a', rating: 96, volume: 0 })), false);
  assert.equal(isThin(row({ id: 'a', rating: QUALITY_MIN_RATE - 1 })), true);
  assert.equal(isThin(row({ id: 'a', volume: QUALITY_MIN_VOLUME - 1 })), true);
  assert.equal(isThin(row({ id: 'a', rating: QUALITY_MIN_RATE, volume: QUALITY_MIN_VOLUME })), false);
});

test('price readings never make a page thin: a product nobody has tracked yet stays indexable', () => {
  assert.deepEqual(decideIndexing(row({ id: 'a', readings: 0 }), []), { index: true, canonicalId: null });
});

test('the sitemap needs enough price readings on top of real data', () => {
  assert.equal(inSitemap(row({ id: 'a', readings: SITEMAP_MIN_READINGS }), []), true);
  assert.equal(inSitemap(row({ id: 'a', readings: SITEMAP_MIN_READINGS - 1 }), []), false);
  assert.equal(inSitemap(row({ id: 'a', price: 0 }), []), false);
});

test('best sibling: most orders, then rating, then readings, then lowest id', () => {
  const sorted = (rows: IndexRow[]) => [...rows].sort(compareBest).map((r) => r.id);
  assert.deepEqual(sorted([row({ id: '2', volume: 5 }), row({ id: '1', volume: 9 })]), ['1', '2']);
  assert.deepEqual(sorted([row({ id: '2', rating: 99 }), row({ id: '1', rating: 91 })]), ['2', '1']);
  assert.deepEqual(sorted([row({ id: '2', readings: 30 }), row({ id: '1', readings: 9 })]), ['2', '1']);
  assert.deepEqual(sorted([row({ id: '30' }), row({ id: '4' }), row({ id: '25' })]), ['4', '25', '30']);
});

test('a duplicate points at its best sibling, and the best one stays the canonical page', () => {
  const best = row({ id: 'best', volume: 9000 });
  const dup = row({ id: 'dup', volume: 40000 - 39000 });
  assert.deepEqual(decideIndexing(dup, [best]), { index: true, canonicalId: 'best' });
  assert.deepEqual(decideIndexing(best, [dup]), { index: true, canonicalId: null });
});

test('a thin sibling is never chosen as canonical, and a thin page is noindex, not a canonical', () => {
  const thin = row({ id: 'thin', volume: 90000, rating: 80 });
  const real = row({ id: 'real', volume: 200 });
  assert.equal(isThin(thin), true);
  assert.deepEqual(decideIndexing(real, [thin]), { index: true, canonicalId: null });
  assert.deepEqual(decideIndexing(thin, [real]), { index: false, canonicalId: null, reason: 'thin' });
});

test('the decision does not depend on the order siblings arrive in', () => {
  const self = row({ id: '5', volume: 100 });
  const sibs = [row({ id: '9', volume: 700 }), row({ id: '7', volume: 700 }), row({ id: '8', volume: 650 })];
  const a = decideIndexing(self, sibs);
  const b = decideIndexing(self, [...sibs].reverse());
  assert.deepEqual(a, b);
  assert.deepEqual(a, { index: true, canonicalId: '7' });
});

test('sitemap selection lists one page per family, and only pages with real data and readings', () => {
  const rows = [
    // same photo: two sellers, one family. 'win' has the most orders.
    row({ id: 'win', imageUrl: 'https://img/same.jpg', volume: 900 }),
    row({ id: 'lose', imageUrl: 'https://img/same.jpg', volume: 100 }),
    // same title once punctuation is ignored, different photos
    row({ id: 't1', title: 'Cat Toy, Smart!', volume: 150 }),
    row({ id: 't2', title: 'cat toy smart', volume: 170 }),
    // alone, fine
    row({ id: 'solo' }),
    // alone but too few readings
    row({ id: 'new', readings: 2 }),
    // alone but nothing to say
    row({ id: 'empty', rating: 0, volume: 0 }),
    // same photo as 'win' but in another region: its own family
    row({ id: 'win-uk', region: 'uk', imageUrl: 'https://img/same.jpg', volume: 250 }),
  ];
  const ids = (rs: IndexRow[]) => selectSitemapProducts(rs).map((r) => `${r.region}:${r.id}`).sort();
  assert.deepEqual(ids(rows), ['de:solo', 'de:t2', 'de:win', 'uk:win-uk']);
  assert.deepEqual(ids([...rows].reverse()), ids(rows));
});

test('a family whose best listing has no readings yet is canonical but unlisted; its twin does not step in', () => {
  const rows = [row({ id: 'a', volume: 900, readings: 1 }), row({ id: 'b', volume: 100, readings: 20, imageUrl: 'https://img/a.jpg' }), ];
  rows[0].imageUrl = 'https://img/a.jpg';
  assert.deepEqual(selectSitemapProducts(rows), []);
  assert.deepEqual(decideIndexing(rows[1], [rows[0]]), { index: true, canonicalId: 'a' });
});

test('placeholder listings are always noindex; a failed lookup keeps the defaults', () => {
  const page = row({ id: '1005007001' });
  assert.deepEqual(pageIndexDecision(page, { self: null, siblings: [] }, true), { index: false, canonicalId: null, reason: 'thin' });
  assert.deepEqual(pageIndexDecision(row({ id: 'x', rating: 0, volume: 0 }), null), { index: true, canonicalId: null });
});

test('the stored row fills a rating or order count the live answer left out', () => {
  const live = row({ id: 'x', rating: 0, volume: 0 });
  const stored = row({ id: 'x', rating: 94, volume: 700 });
  assert.deepEqual(pageIndexDecision(live, { self: stored, siblings: [] }), { index: true, canonicalId: null });
  assert.deepEqual(pageIndexDecision(live, { self: null, siblings: [] }), { index: false, canonicalId: null, reason: 'thin' });
});

test('a chain through photo then title is one family with one canonical, so no canonical points at a page that points elsewhere', () => {
  // A and B share a photo; B and C share a title; A and C share nothing.
  const a = row({ id: 'a', title: 'Alpha lamp', imageUrl: 'https://img/p1.jpg', volume: 200 });
  const b = row({ id: 'b', title: 'Beta lamp', imageUrl: 'https://img/p1.jpg', volume: 400 });
  const c = row({ id: 'c', title: 'beta lamp!', imageUrl: 'https://img/p9.jpg', volume: 800 });
  const lone = row({ id: 'z', title: 'Unrelated', imageUrl: 'https://img/zz.jpg', volume: 9000 });
  const rows = [a, b, c, lone];
  const fam = familyIndex(rows);
  const ids = (r: IndexRow) => (fam.get(`de\u0000${r.id}`) || []).map((m) => m.id).sort();
  assert.deepEqual(ids(a), ['b', 'c']);
  assert.deepEqual(ids(b), ['a', 'c']);
  assert.deepEqual(ids(c), ['a', 'b']);
  assert.deepEqual(ids(lone), []);
  // Every duplicate names C, the best of the whole family: A does not stop at B.
  for (const r of [a, b]) assert.deepEqual(decideIndexing(r, fam.get(`de\u0000${r.id}`)!), { index: true, canonicalId: 'c' });
  assert.deepEqual(decideIndexing(c, fam.get(`de\u0000${c.id}`)!), { index: true, canonicalId: null });
  assert.deepEqual(selectSitemapProducts(rows).map((r) => r.id).sort(), ['c', 'z']);
  // Order of input does not change the answer.
  assert.deepEqual(selectSitemapProducts([...rows].reverse()).map((r) => r.id).sort(), ['c', 'z']);
});
