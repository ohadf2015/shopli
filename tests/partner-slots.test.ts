import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SLOTS,
  emptyStats,
  landingPath,
  parseSlotEvent,
  pickCards,
  slotFromCookie,
  statsFromRows,
  toSlotCard,
  topicPool,
  type Candidate,
} from '../lib/partner-slots';
import { slotIncrements } from '../lib/partner-slots-live';

const slot = SLOTS.imposketch_lobby;
const prod = (id: string, over: Partial<{ price: number; currency: string; rating: number; volume: number; imageUrl: string }> = {}) => ({
  id, price: 5, currency: 'USD', rating: 95, volume: 100, imageUrl: 'https://ae01.alicdn.com/kf/x.jpg', ...over,
});
const cand = (topic: string, productId: string): Candidate => ({ topic, productId, price: 5, currency: 'USD', rating: 95, orders: 100, imageUrl: 'https://x/y.jpg' });

function seq(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

test('a topic pool keeps well rated, priced products with an image, most ordered first, up to five', () => {
  const pool = topicPool('stand', [
    prod('1000001', { volume: 10 }),
    prod('1000002', { volume: 900 }),
    prod('1000003', { rating: 80 }),
    prod('1000004', { price: 0 }),
    prod('1000005', { imageUrl: 'http://insecure/x.jpg' }),
    prod('1000002', { volume: 900 }),
    prod('1000006', { volume: 50 }),
    prod('1000007', { volume: 40 }),
    prod('1000008', { volume: 30 }),
    prod('1000009', { volume: 20 }),
  ], null);
  assert.deepEqual(pool.map((c) => c.productId), ['1000002', '1000006', '1000007', '1000008', '1000009']);
  assert.equal(topicPool('stand', [prod('1000001', { currency: 'USD' })], 'ILS').length, 0, 'a currency-bound slot drops other currencies');
});

test('one card per topic, and with no data every product in a topic takes turns', () => {
  const pool = ['a', 'b', 'c', 'd', 'e'].map((p, i) => cand('stand', `100000${i}`)).concat([cand('stylus', '2000001'), cand('tablet', '3000001')]);
  const shown = new Map<string, number>();
  const rand = seq(7);
  for (let i = 0; i < 2000; i++) {
    const cards = pickCards(pool, emptyStats(), rand);
    assert.deepEqual(cards.map((c) => c.topic).sort(), ['stand', 'stylus', 'tablet']);
    const stand = cards.find((c) => c.topic === 'stand')!;
    shown.set(stand.productId, (shown.get(stand.productId) ?? 0) + 1);
  }
  assert.equal(shown.size, 5);
  for (const n of shown.values()) assert.ok(n > 250 && n < 550, `each product shows about a fifth of the time, got ${n}`);
});

test('a product whose card gets clicked shows more often, and a clicked-but-unbought one still gets turns', () => {
  const pool = ['1000001', '1000002', '1000003'].map((p) => cand('stand', p));
  const stats = statsFromRows(
    [
      { dim: 'topic', key: 'stand', impressions: 900, clicks: 30 },
      { dim: 'product', key: '1000001', impressions: 300, clicks: 25 },
      { dim: 'product', key: '1000002', impressions: 300, clicks: 3 },
      { dim: 'product', key: '1000003', impressions: 300, clicks: 2 },
    ],
    [],
  );
  const rand = seq(3);
  let winner = 0;
  for (let i = 0; i < 1000; i++) if (pickCards(pool, stats, rand)[0].productId === '1000001') winner++;
  assert.ok(winner > 850, `the clicked product leads, got ${winner}`);
  assert.ok(winner < 1000, 'the others still show now and then');
});

test('orders from slot clicks lift a product above one with the same clicks', () => {
  const pool = ['1000001', '1000002'].map((p) => cand('stand', p));
  const rows = [
    { dim: 'product', key: '1000001', impressions: 200, clicks: 8 },
    { dim: 'product', key: '1000002', impressions: 200, clicks: 8 },
  ];
  const stats = statsFromRows(rows, [{ product_id: '1000002', age_days: 1 }, { product_id: '1000002', age_days: 3 }]);
  const rand = seq(11);
  let bought = 0;
  for (let i = 0; i < 1000; i++) if (pickCards(pool, stats, rand)[0].productId === '1000002') bought++;
  assert.ok(bought > 700, `the bought product shows most, got ${bought}`);
});

test('topics are ordered by how often their cards get clicked', () => {
  const pool = [cand('stand', '1000001'), cand('stylus', '2000001'), cand('tablet', '3000001')];
  const stats = statsFromRows(
    [
      { dim: 'topic', key: 'tablet', impressions: 500, clicks: 40 },
      { dim: 'topic', key: 'stand', impressions: 500, clicks: 5 },
      { dim: 'topic', key: 'stylus', impressions: 500, clicks: 5 },
    ],
    [],
  );
  const rand = seq(5);
  let first = 0;
  for (let i = 0; i < 500; i++) if (pickCards(pool, stats, rand)[0].topic === 'tablet') first++;
  assert.ok(first > 450, `the most clicked topic comes first, got ${first}`);
});

test('card links go through Shopli and land on the product page tagged with the partner', () => {
  const card = toSlotCard(slot, cand('stand', '1005001'), 'us', 'https://www.tryshopli.com');
  assert.equal(card.href, 'https://www.tryshopli.com/api/slots/go?s=imposketch_lobby&t=stand&p=1005001&r=us');
  assert.equal(card.seen, 'https://www.tryshopli.com/api/slots/seen?s=imposketch_lobby&t=stand&p=1005001&r=us');
  assert.equal(
    landingPath(slot, 'stand', '1005001', 'us'),
    '/us/product/1005001?utm_source=imposketch&utm_medium=lobby&utm_campaign=draw_gear&utm_content=stand',
  );
});

test('slot events accept only slots, regions, topics and item ids that exist', () => {
  assert.ok(parseSlotEvent({ s: 'lexiclash_teacher', t: 'timer', p: '1005001', r: 'it' }));
  assert.equal(parseSlotEvent({ s: 'imposketch_lobby', t: 'stand', p: '1005001', r: 'it' }), null, 'Imposketch has no Italian slot');
  assert.equal(parseSlotEvent({ s: 'imposketch_lobby', t: 'timer', p: '1005001', r: 'us' }), null);
  assert.equal(parseSlotEvent({ s: 'imposketch_lobby', t: 'stand', p: 'https://evil', r: 'us' }), null);
  assert.equal(parseSlotEvent({ s: 'other', t: 'stand', p: '1005001', r: 'us' }), null);
});

test('views and clicks count per product and per topic under the slot', () => {
  const e = parseSlotEvent({ s: 'imposketch_lobby', t: 'stand', p: '1005001', r: 'us' })!;
  const rows = slotIncrements(e, 'US', true);
  assert.deepEqual(rows.map((r) => [r.surface, r.dim, r.key, r.impressions, r.clicks]), [
    ['imposketch_lobby', 'product', '1005001', 0, 1],
    ['imposketch_lobby', 'topic', 'stand', 0, 1],
  ]);
});

test('only a known slot in the cookie is trusted', () => {
  assert.equal(slotFromCookie({ shopli_slot: 'lexiclash_teacher' }), 'lexiclash_teacher');
  assert.equal(slotFromCookie({ shopli_slot: 'x;drop' }), null);
  assert.equal(slotFromCookie(undefined), null);
});
