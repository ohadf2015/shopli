import test from 'node:test';
import assert from 'node:assert/strict';
import { selectTiktokPicks } from '../lib/tiktok-picks';

const base = { reason: 'price_drop', dropPct: 30, perDay: 20, priceMedian: 20, price: 14, rating: 97, volume: 5000, title: 'מארגן כבלים', imageUrl: 'x.jpg' };
const pick = (id: string, o: Record<string, unknown> = {}) => ({ ...base, productId: id, ...o }) as any;

test('keeps real, selling, well-rated drops under the duty-free line, numbered from 1', () => {
  const pool = [
    pick('1'),
    pick('2', { dropPct: 5 }),
    pick('3', { reason: 'surging' }),
    pick('4', { perDay: 2 }),
    pick('5', { title: 'מדבקות Kawaii' }),
    pick('6', { price: 300 }),
    pick('7', { rating: 90 }),
    pick('8'),
    pick('9'),
    pick('10'),
  ];
  const out = selectTiktokPicks(pool, new Set(['8']), '2026-12-13', 3.4);
  assert.deepEqual(out.map((p) => [p.productId, p.position]), [['1', 1], ['9', 2], ['10', 3]]);
  assert.equal(out[0].usualPrice, 20);
});

test('an exhausted pool gives no picks rather than weaker ones', () => {
  assert.deepEqual(selectTiktokPicks([pick('1', { dropPct: 3 })], new Set(), '2026-12-13', 3.4), []);
});
