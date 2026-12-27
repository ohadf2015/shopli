import { test } from 'node:test';
import assert from 'node:assert/strict';
import { israelPosts } from '../lib/channel-posts';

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

async function posts(data: { drops?: any[]; picks?: any[]; live?: Record<string, number> | null; sent?: string[] }, count = 3) {
  const drops = require('../lib/channel-drops');
  const picks = require('../lib/picks');
  const ali = require('../lib/aliexpress');
  const he = require('../lib/hebrew-titles');
  const saved = [drops.readDropCandidates, picks.readPickCandidates, ali.getOffers, ali.generatePromotionLinks, he.getHebrewTitles];
  drops.readDropCandidates = async () => data.drops ?? [];
  picks.readPickCandidates = async () => data.picks ?? [];
  ali.getOffers = async (ids: string[]) => data.live === null ? null : ids.filter((id) => data.live?.[id]).map((id) => ({ id, price: data.live![id] }));
  ali.generatePromotionLinks = async () => new Map();
  he.getHebrewTitles = async () => new Map();
  try {
    return await israelPosts(new Set(data.sent), count, TODAY);
  } finally {
    [drops.readDropCandidates, picks.readPickCandidates, ali.getOffers, ali.generatePromotionLinks, he.getHebrewTitles] = saved;
  }
}
const ids = (list: Array<{ productId: string }>) => list.map((p) => p.productId);

test('drops that still hold are posted, up to the count, and no popular product fills the rest', async () => {
  const drops = [dropped(1, 15), dropped(2, 12), dropped(3, 10), dropped(4, 11)];
  const live = { 1: 15, 2: 12, 3: 20, 4: 11, 5: 10 };
  assert.deepEqual(ids(await posts({ drops, live, picks: [popular(5)] })), ['4', '2', '1']);
  assert.deepEqual(ids(await posts({ drops, live }, 1)), ['4']);
  const one = await posts({ drops: [drops[0]], live, picks: [popular(5)] });
  assert.deepEqual(ids(one), ['1']);
  assert.match(one[0].post.caption, /במקום ₪20\.00/);
});

test('a day without drops gets one post: the most ordered product at its usual price', async () => {
  const picks = [
    popular(1, { recentPerDay: 60 }),
    popular(2, { recentPerDay: 300, priceMedian: 8 }),
    popular(3, { recentPerDay: 90 }),
    popular(4, { recentPerDay: 200, asOf: ago(5) }),
    popular(5, { recentPerDay: 250, priceSeries: Array(9).fill({ price: 10 }) }),
  ];
  const live = { 1: 10, 2: 10, 3: 10, 4: 10, 5: 10 };
  const [post, ...rest] = await posts({ picks, live });
  assert.equal(rest.length, 0);
  assert.equal(post.productId, '3');
  assert.match(post.post.caption, /^היום לא מצאנו ירידת מחיר/);
  assert.deepEqual(ids(await posts({ picks, live, sent: ['3'] })), ['1']);
});

test('nothing is posted when nothing fits, and a run without live prices fails', async () => {
  assert.deepEqual(await posts({ picks: [popular(1, { recentPerDay: 5 })], live: { 1: 10 } }), []);
  assert.deepEqual(await posts({ picks: [popular(1)], live: { 1: 13 } }), []);
  await assert.rejects(posts({ drops: [dropped(1, 15)], live: null }), /no prices/);
});
