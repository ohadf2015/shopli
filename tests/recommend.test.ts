import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeCatalogue, recommendFromCatalogue, type CatalogueRow } from '../lib/recommend';
import { tokenizeTitle } from '../lib/similar';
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
    category_path: '',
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
    [{ id: '999', title: 'other widget', price: 20, currency: 'USD', collection: 'Power banks' }],
    [row(1), row(2), row(3)],
    { now: NOW }
  );
  assert.equal(tier, 'similar');
  assert.equal(items.length, 3);
});

test('ended listings, rows under the quality floor and excluded ids are left out', () => {
  const catalogue = [
    row(0),
    row(1),
    row(2, { rating: 85 }),
    row(3, { volume: 50 }),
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
  const catalogue = Array.from({ length: 80 }, (_, n) => row(n + 1, { product_type: `Type ${n}`, title: `${word(n + 1)} gizmo` }));
  catalogue.push(row(90, { product_type: 'Other', title: 'unrated bestseller', volume: 99999, rating: 92 }));
  const a = recommendFromCatalogue([seed], catalogue, { spreadKey: '1005001', now: NOW });
  const b = recommendFromCatalogue([seed], catalogue, { spreadKey: '1005002', now: NOW });
  assert.equal(a.tier, 'popular');
  assert.equal(a.items.length, 8);
  const ids = (x: typeof a) => x.items.map((i) => i.productId);
  assert.notDeepEqual(ids(a), ids(b));
  assert.notDeepEqual(ids(a).slice(1), ids(b).slice(0, 7), 'adjacent keys must not shift the window by one');
  assert.deepEqual(recommendFromCatalogue([seed], catalogue, { spreadKey: '1005001', now: NOW }), a);
  const topSixty = new Set(catalogue.slice(0, 60).map((r) => r.product_id));
  assert.ok(a.items.every((i) => topSixty.has(i.productId)), 'popular stays in the featured top 60');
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

const quiet = async (fn: () => Promise<void>) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    await fn();
  } finally {
    console.warn = warn;
  }
};
const dbRow = (title: string) => ({ product_id: '1', title, price: '2.50', currency: 'USD', volume: '300', rating: '95.5', updated_at: new Date(NOW) });

test('the catalogue read fails open: a slow read gives null but still fills the cache; bad rows are skipped', () =>
  quiet(async () => {
    let calls = 0;
    const slow = (strings: TemplateStringsArray) => {
      calls++;
      const rows = strings.join('').includes('feed_products') ? [dbRow('t'), { ...dbRow('bad'), product_id: '2', updated_at: null }] : [];
      return new Promise((resolve) => setTimeout(() => resolve(rows), 80));
    };
    assert.equal(await getRecommendationCatalogue('fr', { capMs: 20, sql: slow }), null);
    await new Promise((r) => setTimeout(r, 100));
    const rows = (await getRecommendationCatalogue('fr', { capMs: 20, sql: slow }))!;
    assert.equal(calls, 2, 'one feed read and one copies read');
    assert.deepEqual(rows.map((r) => [r.product_id, r.price, r.updated_at]), [['1', 2.5, new Date(NOW).toISOString()]]);
    assert.deepEqual(await getRecommendationCatalogue('nowhere', { sql: slow }), []);
  }));

test('a failed read is kept empty for 60 s, then retried', () =>
  quiet(async () => {
    let clock = NOW;
    let calls = 0;
    let fail = true;
    const sql = () => {
      calls++;
      return fail ? Promise.reject(new Error('down')) : Promise.resolve([dbRow('back')]);
    };
    const read = () => getRecommendationCatalogue('de', { capMs: 50, sql, now: () => clock });
    assert.equal(await read(), null);
    clock += 59_000;
    assert.equal(await read(), null);
    assert.equal(calls, 2, 'no second read inside the minute');
    fail = false;
    clock += 2_000;
    assert.equal((await read())![0].title, 'back');
  }));

test('stale rows are served while one refresh runs', () =>
  quiet(async () => {
    let clock = NOW;
    let title = 'old';
    let calls = 0;
    const release: Array<() => void> = [];
    const sql = () => {
      calls++;
      const rows = [dbRow(title)];
      return calls <= 2 ? Promise.resolve(rows) : new Promise((resolve) => release.push(() => resolve(rows)));
    };
    const read = () => getRecommendationCatalogue('es', { capMs: 50, sql, now: () => clock });
    assert.equal((await read())![0].title, 'old');
    clock += 61 * 60_000;
    title = 'new';
    assert.equal((await read())![0].title, 'old', 'stale rows answer at once');
    assert.equal((await read())![0].title, 'old');
    assert.equal(calls, 4, 'concurrent requests share one refresh');
    release.forEach((go) => go());
    await new Promise((r) => setTimeout(r, 0));
    assert.equal((await read())![0].title, 'new');
  }));

test('within the similar tier, title overlap beats orders and price closeness breaks ties', () => {
  const s = { id: '1', title: 'mini projector android wifi', price: 50, currency: 'USD', categoryPath: 'Electronics > Video' };
  const path = { product_type: '', category_path: 'Electronics > Video' };
  const { items } = recommendFromCatalogue(
    [s],
    [
      row(1, { ...path, title: 'ceiling speaker', volume: 90000 }),
      row(2, { ...path, title: 'mini projector android portable cheap', volume: 1500 }),
      row(3, { ...path, title: 'android projector budget', price: 49, volume: 1200 }),
      row(4, { ...path, title: 'android projector deluxe', price: 120, volume: 80000 }),
    ],
    { now: NOW }
  );
  assert.deepEqual(items.map((i) => i.productId), ['1002', '1003', '1004', '1001']);
});

test('a seasonal collection alone is not "similar": no shared word, no shared path', () => {
  const tee = { id: '1', title: 'Cherry print cotton T-shirt', price: 9, currency: 'USD', collection: 'Black Friday' };
  const gloves = [0, 1, 2, 3].map((n) => row(10 + n, { product_type: 'Black Friday', title: `${word(n)} winter touchscreen gloves` }));
  const pathed = [0, 1, 2].map((n) =>
    row(20 + n, { product_type: '', category_path: 'Apparel Accessories > Gloves & Mittens', title: `${word(n + 5)} knitted mittens` })
  );
  const { tier } = recommendFromCatalogue([{ ...tee, categoryPath: "Men's Clothing > Tops & Tees" }], [...gloves, ...pathed], { now: NOW });
  assert.equal(tier, 'popular');
});

test('Cyrillic titles tokenize and match within the category path', () => {
  assert.deepEqual(tokenizeTitle('Проектор MAGCUBIC Bürostuhl'), ['проектор', 'magcubic', 'bürostuhl']);
  const path = 'Бытовая электроника > Домашнее аудио и видео';
  const catalogue = [
    row(1, { product_type: '', category_path: path, title: 'Саундбар для телевизора' }),
    row(2, { product_type: '', category_path: path, title: 'Проектор портативный 4K', volume: 200 }),
    row(3, { product_type: '', category_path: path, title: 'Проектор мини светодиодный', volume: 300 }),
    row(4, { product_type: '', category_path: path, title: 'Пульт для телевизора' }),
  ];
  const { tier, items } = recommendFromCatalogue(
    [{ id: '9', title: 'Проектор MAGCUBIC HY300 Android', price: 20, currency: 'USD', categoryPath: path }],
    catalogue,
    { now: NOW }
  );
  assert.equal(tier, 'similar');
  assert.deepEqual(items.slice(0, 2).map((i) => i.productId).sort(), ['1002', '1003'], 'projectors lead');
});

test('a product in both tables appears once, with the copy path and the fresher price', () => {
  const feed = [row(1, { price: 10, updated_at: hoursAgo(40) }), row(2)];
  const copies = [row(1, { product_type: '', category_path: 'A > B', price: 12, updated_at: hoursAgo(3) })];
  const merged = mergeCatalogue(feed, copies);
  assert.equal(merged.length, 2);
  const one = merged.find((r) => r.product_id === '1001')!;
  assert.deepEqual([one.price, one.category_path, one.product_type], [12, 'A > B', 'Power banks']);
});

test('the popular tier takes one per top-level category while others remain', () => {
  const now = Date.parse('2026-12-06T00:00:00Z');
  const row = (id: string, category_path: string, volume: number): CatalogueRow => ({
    product_id: id, title: `Item ${id} unique${id}`, price: 5, currency: 'USD', image_url: 'https://x/i.jpg',
    product_type: '', category_path, google_category: '', volume, rating: 98, updated_at: new Date(now).toISOString(),
  } as CatalogueRow);
  const catalogue = [
    ...Array.from({ length: 6 }, (_, i) => row(`10${i}`, `Phones > Kind ${i}`, 9000 - i)),
    ...Array.from({ length: 4 }, (_, i) => row(`20${i}`, `Top ${i} > Any`, 5000 - i)),
  ];
  const { tier, items } = recommendFromCatalogue([{ title: 'Nothing alike zzz', price: 5, currency: 'USD' }], catalogue, { limit: 6, now });
  assert.equal(tier, 'popular');
  assert.equal(items.filter((i) => i.productId.startsWith('20')).length, 4);
  assert.equal(items[0].productId.slice(0, 2) === '10' || items.some((i) => i.productId.startsWith('10')), true);
  assert.equal(items.length, 6);
});
