import { test } from 'node:test';
import assert from 'node:assert/strict';
import { israelPosts, versusPair } from '../lib/channel-posts';

const TODAY = '2026-12-26';
const ago = (n: number) => new Date(Date.parse(TODAY) - n * 86_400_000).toISOString().slice(0, 10);
const NAMES = ['מנורה', 'אוזניות', 'שעון', 'תיק', 'כבל'];
const dropped = (id: number, price: number) => ({
  productId: String(id), title: NAMES[id - 1], imageUrl: `https://ae01.alicdn.com/kf/${id}.jpg`, currency: 'ILS', rating: 97, volume: 5000, category: '',
  history: [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => ({ day: ago(n), price: n > 1 ? 20 : price, volume: null })),
});
const popular = (id: number, over = {}) => ({
  productId: String(id), title: NAMES[id - 1], imageUrl: `https://ae01.alicdn.com/kf/${id}.jpg`, currency: 'ILS', price: 10, priceMedian: 10,
  recentPerDay: 100, asOf: ago(0), reason: 'surging', priceSeries: Array(10).fill({ price: 10 }), ...over,
});

const trendPage = (slug: string, liveOn: string, ids: number[]) => ({
  slug, liveOn, body: { name: 'מכונת תספורת', listings: ids.map((id) => ({ id: String(id), title: NAMES[id - 1], imageUrl: `https://ae01.alicdn.com/kf/${id}.jpg` })) },
});

type Data = { drops?: any[]; picks?: any[]; trends?: any[]; live?: Record<string, number> | null; sent?: string[]; today?: string; english?: Record<string, string> | null };

async function posts(data: Data, count = 3) {
  const drops = require('../lib/channel-drops');
  const picks = require('../lib/picks');
  const ali = require('../lib/aliexpress');
  const he = require('../lib/hebrew-titles');
  const trends = require('../lib/trend-page-store');
  const saved = [drops.readDropCandidates, picks.readPickCandidates, ali.getOffers, ali.generatePromotionLinks, he.getHebrewTitles, trends.liveTrendPages];
  drops.readDropCandidates = async () => data.drops ?? [];
  picks.readPickCandidates = async () => data.picks ?? [];
  ali.getOffers = async (ids: string[], region: string) => {
    if (region === 'us') return data.english === null ? null : ids.map((id) => ({ id, title: data.english?.[id] ?? '' }));
    return data.live === null ? null : ids.filter((id) => data.live?.[id]).map((id) => ({ id, price: data.live![id] }));
  };
  ali.generatePromotionLinks = async () => new Map();
  he.getHebrewTitles = async () => new Map();
  trends.liveTrendPages = async () => data.trends ?? [];
  try {
    return await israelPosts(new Set(data.sent), count, data.today ?? TODAY);
  } finally {
    [drops.readDropCandidates, picks.readPickCandidates, ali.getOffers, ali.generatePromotionLinks, he.getHebrewTitles, trends.liveTrendPages] = saved;
  }
}
const marks = (list: Array<{ marks: string[] }>) => list.map((p) => p.marks.join(' '));
/** The kinds rotate over a week that starts here. */
const SUNDAY = '2026-12-20';
const weekday = (n: number) => new Date(Date.parse(SUNDAY) + n * 86_400_000).toISOString().slice(0, 10);
const live = { 1: 10, 2: 12, 3: 20, 4: 9, 5: 8 };
const varied = (today: string) => [1, 2, 3, 4, 5].map((id) => popular(id, { price: live[id as 1], priceMedian: live[id as 1], recentPerDay: 100 - id, category: `c${id}`, perDay: id === 3 ? 10 : 90, spanDays: 14, asOf: today }));

test('drops that still hold are posted, up to the count', async () => {
  const drops = [dropped(1, 15), dropped(2, 12), dropped(3, 10), dropped(4, 11)];
  const now = { 1: 15, 2: 12, 3: 20, 4: 11 };
  assert.deepEqual(marks(await posts({ drops, live: now })), ['4', '2', '1']);
  assert.deepEqual(marks(await posts({ drops, live: now }, 1)), ['4']);
  assert.match((await posts({ drops: [drops[0]], live: now }))[0].post.caption, /^📉 <b>₪15\.00 במקום ₪20\.00: מנורה<\/b>/);
});

test('the extra post closes the morning and takes the last place', async () => {
  const all = await posts({ drops: [dropped(1, 15), dropped(2, 12), dropped(4, 11)], live: { 1: 15, 2: 12, 4: 11, 5: 10 }, picks: [popular(5)] });
  assert.deepEqual(marks(all), ['4', '2', 'extra:5']);
  assert.ok(all[2].post.quiz);
});

test('each weekday has its own kind of extra post', async () => {
  const kind = async (n: number) => {
    const today = weekday(n);
    const [{ post, marks: m }] = await posts({ picks: varied(today), live, today, trends: [trendPage('hair-clipper', today, [1, 2, 3])] });
    return m[0].startsWith('list:') ? 'list' : m[0].startsWith('trend:') ? 'trend' : post.quiz ? (m.length === 2 ? 'versus' : 'guess') : 'jump';
  };
  const kinds: string[] = [];
  for (let n = 0; n < 7; n++) kinds.push(await kind(n));
  assert.deepEqual(kinds, ['guess', 'jump', 'versus', 'trend', 'list', 'guess', 'versus']);
});

test('a kind with nothing to show gives way to another, and what the channel had stays out', async () => {
  const monday = weekday(1);
  const flat = varied(monday).map((p) => ({ ...p, perDay: 90 }));
  assert.deepEqual(marks(await posts({ picks: flat, live, today: monday })), ['extra:3']);
  assert.deepEqual(marks(await posts({ picks: flat, live, today: monday, sent: ['extra:3'] })), ['extra:2']);
  const old = trendPage('scarf', ago(60), [1, 2, 3]);
  assert.deepEqual(marks(await posts({ picks: flat.map((p) => ({ ...p, asOf: weekday(3) })), live, today: weekday(3), trends: [old] })), ['extra:3']);
});

test('a product dearer than usual this morning, with a short record, or not fit for a public channel is left out', async () => {
  const picks = [
    popular(1, { recentPerDay: 60 }),
    popular(2, { recentPerDay: 300, priceMedian: 8 }),
    popular(3, { recentPerDay: 90 }),
    popular(4, { recentPerDay: 200, asOf: ago(5) }),
    popular(5, { recentPerDay: 250, priceSeries: Array(9).fill({ price: 10 }) }),
    popular(5, { productId: '6', recentPerDay: 400, title: 'צעצועי כוסיות מיני' }),
  ];
  const same = { 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10 };
  assert.deepEqual(marks(await posts({ picks, live: same, today: TODAY })), ['extra:3']);
});

test('the two products of a question differ enough in price, and not too much', () => {
  const p = (id: string, price: number) => popular(1, { productId: id, price, category: id }) as any;
  assert.equal(versusPair([p('2', 10), p('4', 10.5), p('6', 40)]), null);
  assert.deepEqual(versusPair([p('2', 10), p('4', 10.5), p('6', 15)])!.map((x) => x.productId), ['2', '6']);
  assert.deepEqual(versusPair([p('3', 10), p('5', 15)])!.map((x) => x.productId), ['5', '3']);
});

test('nothing is posted when nothing fits, and a run without live prices fails', async () => {
  assert.deepEqual(await posts({ picks: [popular(1, { recentPerDay: 5 })], live: { 1: 10 } }), []);
  assert.deepEqual(await posts({ picks: [popular(1)], live: { 1: 13 } }), []);
  await assert.rejects(posts({ drops: [dropped(1, 15)], live: null }), /no prices/);
  await assert.rejects(posts({ picks: [popular(1)], live: null }), /no prices/);
});

test('a product its Hebrew name misnames stays out, and a failed look at the English names stops nothing', async () => {
  const tent = { title: 'אוהל PaperLite' };
  const english = { 1: 'PaperLite Tent Vestibule Mat', 3: 'PaperLite Tent Vestibule Mat' };
  const drops = [{ ...dropped(1, 12), ...tent }, dropped(2, 15)];
  const now = { 1: 12, 2: 15, 3: 20, 5: 8 };
  assert.deepEqual(marks(await posts({ drops, live: now, english })), ['2']);
  assert.deepEqual(marks(await posts({ drops, live: now, english: null })), ['1', '2']);
  const picks = [popular(3, { ...tent, price: 20, priceMedian: 20 }), popular(5, { price: 8, priceMedian: 8 })];
  assert.deepEqual(marks(await posts({ picks, live: now, english })), ['extra:5']);
});
