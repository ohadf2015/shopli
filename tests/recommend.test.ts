import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommendFromCatalogue, type CatalogueRow } from '../lib/recommend';
import { getRecommendationCatalogue } from '../lib/feed-store';
import { withHebrewTitles } from '../lib/hebrew-titles';

const NOW = Date.parse('2026-12-06T12:00:00Z');
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const word = (n: number) => `k${String.fromCharCode(97 + Math.floor(n / 26))}${String.fromCharCode(97 + (n % 26))}`;

function row(n: number, over: Partial<CatalogueRow> = {}): CatalogueRow {
  return {
    product_id: String(1000 + n),
    title: `${word(n)} widget`,
    price: 20,
    currency: 'USD',
    image_url: 'https://img/x.jpg',
    product_type: 'Power banks',
    google_category: '',
    volume: 5000 - n,
    rating: 96,
    updated_at: hoursAgo(2),
    ...over,
  };
}

const seed = { id: '1000', title: 'kaa widget', price: 20, currency: 'USD' };

test('similar tier: same collection, seed and its near-duplicates left out', () => {
  const catalogue = [row(0), row(1), row(2), row(3), row(4, { title: 'kaa widget pro' })];
  const { tier, items } = recommendFromCatalogue([seed], catalogue, { now: NOW });
  assert.equal(tier, 'similar');
  assert.deepEqual(items.map((i) => i.productId), ['1001', '1002', '1003']);
});

test('a seed missing from the catalogue matches on the collection it was given', () => {
  const { tier, items } = recommendFromCatalogue(
    [{ id: '999', title: 'other thing', price: 20, currency: 'USD', category: 'Power banks' }],
    [row(1), row(2), row(3)],
    { now: NOW }
  );
  assert.equal(tier, 'similar');
  assert.equal(items.length, 3);
});

test('ended listings, rows under the featured gate and excluded ids are left out', () => {
  const catalogue = [
    row(0),
    row(1),
    row(2, { rating: 90 }),
    row(3, { volume: 500 }),
    row(4, { product_id: '1005010044108059' }),
    row(5),
    row(6),
    row(7),
  ];
  const { tier, items } = recommendFromCatalogue([seed], catalogue, { exclude: ['1007'], now: NOW });
  assert.equal(tier, 'similar');
  assert.deepEqual(items.map((i) => i.productId), ['1001', '1005', '1006']);
});

test('too few alike: popular tier, spread by key, deterministic', () => {
  const catalogue = Array.from({ length: 80 }, (_, n) => row(n + 1, { product_type: `Type ${n}` }));
  const a = recommendFromCatalogue([seed], catalogue, { spreadKey: '1005001', now: NOW });
  const b = recommendFromCatalogue([seed], catalogue, { spreadKey: '1005002', now: NOW });
  assert.equal(a.tier, 'popular');
  assert.equal(a.items.length, 8);
  const ids = (x: typeof a) => x.items.map((i) => i.productId);
  assert.notDeepEqual(ids(a), ids(b));
  assert.notDeepEqual(ids(a).slice(1), ids(b).slice(0, 7), 'adjacent keys must not shift the window by one');
  assert.deepEqual(recommendFromCatalogue([seed], catalogue, { spreadKey: '1005001', now: NOW }), a);
  const topSixty = new Set(catalogue.slice(0, 60).map((r) => r.product_id));
  assert.ok(a.items.every((i) => topSixty.has(i.productId)));
});

test('an exhausted catalogue returns an empty list', () => {
  assert.deepEqual(recommendFromCatalogue([seed], [], { now: NOW }).items, []);
  const allOut = [row(0), row(1, { rating: 50 }), row(2, { title: 'kaa widget' })];
  assert.deepEqual(recommendFromCatalogue([seed], allOut, { now: NOW }).items, []);
});

test('a stored price older than 36 hours is not shown', () => {
  const catalogue = [row(1, { updated_at: hoursAgo(35) }), row(2, { updated_at: hoursAgo(37) }), row(3)];
  const { items } = recommendFromCatalogue([seed], catalogue, { now: NOW });
  assert.deepEqual(items.map((i) => i.price), [20, null, 20]);
});

test('Hebrew titles replace the stored titles on il', async () => {
  const { items } = recommendFromCatalogue([seed], [row(1), row(2), row(3)], { now: NOW });
  const titled = await withHebrewTitles('il', items, (i) => i.productId, async () => new Map([['1002', 'סוללה ניידת']]));
  assert.deepEqual(titled.map((i) => i.title), ['kab widget', 'סוללה ניידת', 'kad widget']);
});

test('the catalogue read fails open: errors and slow reads give an empty list, a slow read still fills the cache', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    const failing = () => Promise.reject(new Error('down'));
    assert.deepEqual(await getRecommendationCatalogue('de', 50, failing), []);

    let calls = 0;
    const slow = () => {
      calls++;
      return new Promise((resolve) =>
        setTimeout(() => resolve([{ product_id: 1, title: 't', price: '2.50', currency: 'USD', volume: '3', rating: '95.5', updated_at: new Date(NOW) }]), 80)
      );
    };
    assert.deepEqual(await getRecommendationCatalogue('fr', 20, slow), []);
    await new Promise((r) => setTimeout(r, 100));
    const rows = await getRecommendationCatalogue('fr', 20, slow);
    assert.deepEqual(await getRecommendationCatalogue('nowhere', 20, slow), []);
    assert.equal(calls, 1);
    assert.equal(rows[0].price, 2.5);
    assert.equal(rows[0].updated_at, new Date(NOW).toISOString());
  } finally {
    console.warn = warn;
  }
});
