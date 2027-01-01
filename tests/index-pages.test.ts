import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOOGLE_MIN_ASKED, GOOGLE_MIN_ORDERS, GOOGLE_MIN_READINGS, GOOGLE_RULES_SINCE } from '../lib/index-policy';
import { getFamily, listIndexableProductPages } from '../lib/index-pages';

type Sql = (s: TemplateStringsArray, ...v: unknown[]) => Promise<Array<Record<string, unknown>>>;

const feedRow = (id: string, over: Record<string, unknown> = {}) => ({
  product_id: id,
  region: 'de',
  title: `Item ${id}`,
  price: '9.50',
  rating: '95',
  volume: '1000',
  image_url: `https://img/${id}.jpg`,
  updated_at: '2026-12-06T03:00:00Z',
  readings: 8,
  ...over,
});

function fakeSql(tables: { feed?: Array<Record<string, unknown>>; demand?: Array<Record<string, unknown>>; family?: Array<Record<string, unknown>>; asked?: Array<Record<string, unknown>>; swept?: Array<Record<string, unknown>> }): Sql {
  return async (s) => {
    const q = s.join('?');
    if (q.includes('FROM feed_products f') && q.includes('LIMIT')) return q.includes('is_self') ? tables.family || [] : tables.feed || [];
    if (q.includes('FROM product_copies c')) return tables.demand || [];
    if (q.includes('FROM swept_prices s')) return tables.swept || [];
    if (q.includes('GROUP BY product_id') && q.includes('AS asked')) return tables.asked || [];
    return [];
  };
}

test('the sitemap lists swept products with real data once per family, and keeps pages visitors asked for', async () => {
  const sql = fakeSql({
    feed: [
      feedRow('1', { volume: '900', image_url: 'https://img/s.jpg' }),
      feedRow('2', { volume: '100', image_url: 'https://img/s.jpg' }), // twin of 1
      feedRow('3', { readings: 1 }), // too few readings
      feedRow('4', { rating: '0', volume: '0' }), // nothing to say
    ],
    demand: [
      { product_id: '1', region: 'de', body: {}, saved_at: '2026-12-07T10:00:00Z', readings: 8 }, // already listed: only marked as asked for
      {
        product_id: '9',
        region: 'es',
        body: { title: 'Asked for', price: 12.5, rating: 93, volume: 400, imageUrl: 'https://img/9.jpg' },
        saved_at: '2026-12-07T10:00:00Z',
        readings: 6,
      },
      { product_id: '8', region: 'es', body: { title: 'Asked for, thin', price: 0, imageUrl: '' }, saved_at: '2026-12-07T10:00:00Z', readings: 9 },
    ],
  });
  assert.deepEqual(await listIndexableProductPages(14, 100, sql), [
    { region: 'de', productId: '1', imageUrl: 'https://img/s.jpg', seenOn: GOOGLE_RULES_SINCE, demand: true, hidden: true },
    { region: 'es', productId: '9', imageUrl: 'https://img/9.jpg', seenOn: GOOGLE_RULES_SINCE, demand: true, hidden: true },
  ]);
});

test('a failing database lists nothing instead of throwing, so the sitemap route can refuse to cache it', async () => {
  const down: Sql = async () => {
    throw new Error('down');
  };
  assert.deepEqual(await listIndexableProductPages(14, 10, down), []);
  assert.deepEqual(await listIndexableProductPages(14, 10, null), []);
});

test('the family lookup separates the product from its twins, and a failure is null, not "no twins"', async () => {
  const sql = fakeSql({
    family: [
      { ...feedRow('1'), is_self: true, readings: 3 },
      { ...feedRow('2', { volume: '4000' }), is_self: false, readings: 12 },
    ],
  });
  const family = await getFamily('1', 'de', 14, sql);
  assert.equal(family?.self?.id, '1');
  assert.equal(family?.self?.readings, 3);
  assert.deepEqual(family?.siblings.map((r) => [r.id, r.volume, r.readings]), [['2', 4000, 12]]);

  assert.deepEqual(await getFamily('7', 'de', 14, fakeSql({ family: [] })), { self: null, siblings: [], regions: [], asked: 0 });
  const down: Sql = async () => {
    throw new Error('down');
  };
  assert.equal(await getFamily('3', 'de', 14, down), null);
  assert.equal(await getFamily('3', 'de', 14, null), null);
  assert.equal((await getFamily('1', 'de', 14, down))?.self?.id, '1', 'a read from the last hour answers without the database');
});

test('one English page per product is open to Google, and a later price change moves its date', async () => {
  const sql = fakeSql({
    feed: [
      feedRow('1', { region: 'eu', readings: GOOGLE_MIN_READINGS, changed_on: '2027-02-03' }),
      feedRow('1', { region: 'uk', readings: GOOGLE_MIN_READINGS }),
    ],
    asked: [{ product_id: '1', asked: GOOGLE_MIN_ASKED }],
  });
  const pages = Object.fromEntries((await listIndexableProductPages(14, 100, sql)).map((p) => [p.region, [p.hidden, p.seenOn]]));
  assert.deepEqual(pages, { eu: [false, '2027-02-03'], uk: [true, GOOGLE_RULES_SINCE] });
});

test('a best seller outside the daily record is listed and open to Google on a week of swept prices', async () => {
  const sql = fakeSql({
    feed: [
      feedRow('1', { region: 'ru', readings: 0, volume: String(GOOGLE_MIN_ORDERS) }),
      feedRow('2', { region: 'ru', readings: 0, volume: String(GOOGLE_MIN_ORDERS) }),
    ],
    swept: [
      { product_id: '1', region: 'ru', swept: GOOGLE_MIN_READINGS },
      { product_id: '2', region: 'ru', swept: GOOGLE_MIN_READINGS - 1 },
    ],
  });
  assert.deepEqual((await listIndexableProductPages(14, 100, sql)).map((p) => [p.productId, p.hidden]), [['1', false]]);
});
