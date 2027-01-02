import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anyJudged, barPosition, dutyShare, fairNow, sharedModel, trendView } from '../lib/trend-view';
import type { TrendListing, TrendPageBody } from '../lib/trend-page';
import type { PricePoint } from '../lib/verdict';

const TODAY = '2027-01-02';
const daysAgo = (n: number) => new Date(Date.parse(TODAY) - n * 86400000).toISOString().slice(0, 10);

const listing = (id: string, over: Partial<TrendListing> = {}): TrendListing => ({
  id, title: `Hair clipper ${id}`, price: 20, currency: 'EUR', imageUrl: 'https://ae01.alicdn.com/a.jpg', affiliateLink: '',
  volume: 5000, rating: 96, perDay: null, trackedDays: 0, reviews: null, ...over,
});

const body = (listings: TrendListing[]): TrendPageBody => ({
  topic: 'hair clipper', name: 'Hair Clipper', region: 'eu', listings, topPickId: listings[0]?.id ?? null,
  priceHistory: [], ordersPerDay: [], checkedAt: `${daysAgo(1)}T08:00:00.000Z`, source: 'radar',
});

/** One reading a day up to today: `usual` for all but the last, which is `now`. */
const record = (days: number, usual: number, now: number, perDay = 10): PricePoint[] =>
  Array.from({ length: days }, (_, i) => ({ day: daysAgo(days - 1 - i), price: i === days - 1 ? now : usual, volume: 5000 + i * perDay }));

test('the pick is a fairly priced listing, not a better rated one that costs more than usual', () => {
  const v = trendView(body([listing('a', { rating: 98 }), listing('b', { rating: 94 }), listing('c', { rating: 97 })]), new Map([
    ['a', record(18, 16, 21)],
    ['b', record(12, 24, 21)],
    ['c', record(3, 9, 9)],
  ]), TODAY);
  assert.equal(v.body.topPickId, 'b');
  assert.deepEqual(v.body.listings.map((l) => l.id), ['b', 'c', 'a'], 'then the ones we cannot judge, then the dear one');
  assert.deepEqual(['a', 'b', 'c'].map((id) => v.checks![id].verdict.kind), ['wait', 'good', 'new']);
  assert.equal(fairNow(v.checks!.b), true);
  assert.equal(fairNow(v.checks!.a), false);
  assert.equal(anyJudged(v), true);
  assert.equal(v.body.priceHistory.length, 12, "the chart is the new pick's");
  assert.equal(v.body.ordersPerDay.length, 11);
});

test('the page shows the newest recorded price and the rate behind it', () => {
  const v = trendView(body([listing('a', { price: 30 })]), new Map([['a', record(12, 20, 22, 7)]]), TODAY);
  assert.equal(v.body.listings[0].price, 22);
  assert.equal(v.body.listings[0].perDay, 7);
  assert.equal(v.checks!.a.priceDay, TODAY);
  const older = trendView(body([listing('a', { price: 30 })]), new Map([['a', record(12, 20, 22).slice(0, 8)]]), TODAY);
  assert.equal(older.body.listings[0].price, 30, 'a reading older than the page does not replace its price');
});

test('a short record is called too new, and an old price is not judged', () => {
  const young = trendView(body([listing('a')]), new Map([['a', record(4, 30, 20)]]), TODAY);
  assert.equal(young.checks!.a.verdict.kind, 'new');
  assert.equal(anyJudged(young), false);
  assert.equal(young.body.topPickId, 'a', 'it can still be the pick');
  const old = trendView({ ...body([listing('a')]), checkedAt: `${daysAgo(6)}T08:00:00.000Z` }, new Map([['a', record(20, 30, 20).slice(0, 13)]]), TODAY);
  assert.equal(old.checks!.a.stale, true);
  assert.equal(fairNow(old.checks!.a), false);
  assert.equal(anyJudged(old), false);
});

test('without our record the page is as stored and says nothing about the prices', () => {
  const stored = body([listing('a'), listing('b')]);
  assert.deepEqual(trendView(stored, null, TODAY), { body: stored, checks: null });
});

test('a model name counts when two listings share it', () => {
  const t = (...titles: string[]) => sharedModel(titles.map((title) => ({ title })));
  assert.equal(t('Kemei 2299 Trimmer KM-2299 Professional', 'Kemei KM2299 Hair Clipper', 'Metal LCD clipper'), 'KM-2299');
  assert.equal(t('Kemei KM-2299 KM-2299 clipper', 'Metal clipper'), null);
  assert.equal(t('USB C 100W charger', 'USB C 100W cable'), null);
});

test('the bar and the duty share', () => {
  assert.equal(barPosition(15, 25, 20), 50);
  assert.equal(barPosition(15, 25, 30), 100);
  assert.equal(barPosition(20, 20, 20), 50);
  assert.equal(dutyShare(8.99), 33);
  assert.equal(dutyShare(100), null);
  assert.equal(dutyShare(0), null);
});
