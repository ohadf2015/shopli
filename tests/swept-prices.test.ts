import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergeHistory, readSwept, recordedReadings, recordSwept } from '../lib/swept-prices';
import { longerRecord } from '../lib/price-check-live';
import { readPriceHistories } from '../lib/trend-velocity';
import { computeVerdict } from '../lib/verdict';

const swept = (day: string, price: number) => ({ day, price, volume: null });

test('five swept days are enough for a verdict, and the daily record wins a shared day', () => {
  const recorded = [{ day: '2026-12-18', price: 10, volume: 100 }];
  const h = mergeHistory(recorded, ['16', '17', '18', '19', '20'].map((d) => swept(`2026-12-${d}`, 12)));
  assert.deepEqual(h.map((p) => p.day.slice(8)), ['16', '17', '18', '19', '20']);
  assert.equal(h[2].price, 10);
  const v = computeVerdict({ priceNow: 12, rating: 95, history: h });
  assert.equal(v.kind, 'fair');
  assert.equal(v.readings, 5);
});

test('orders per day ignore days without an order count', () => {
  const recorded = [{ day: '2026-12-10', price: 10, volume: 100 }, { day: '2026-12-15', price: 10, volume: 150 }];
  const alone = computeVerdict({ priceNow: 10, rating: 95, history: recorded }).perDay;
  const h = mergeHistory(recorded, [swept('2026-12-09', 10), swept('2026-12-12', 10), swept('2026-12-20', 10)]);
  assert.equal(alone, 10);
  assert.equal(computeVerdict({ priceNow: 10, rating: 95, history: h }).perDay, alone);
});

test('swept days never count toward the Google and sitemap rules', () => {
  const recorded = [{ day: '2026-12-15', price: 10, volume: 150 }];
  assert.equal(recordedReadings(mergeHistory(recorded, [swept('2026-12-16', 10), swept('2026-12-17', 10)])), 1);
  assert.match(readFileSync('pages/[region]/product/[id].tsx', 'utf8'), /\?\? recordedReadings\(history\)/);
  assert.doesNotMatch(readFileSync('lib/index-pages.ts', 'utf8'), /swept_prices/);
});

test('a missing table or a failed write leaves the rest of the page and the sweep alone', async () => {
  const broken = async () => { throw new Error('relation "swept_prices" does not exist'); };
  assert.deepEqual(await readSwept(broken, '1', 'de', 60), []);
  assert.equal(await recordSwept(broken, 'de', [{ id: '1', price: 5 }]), false);
});

test('swept days never decide which of two listing numbers is recorded', () => {
  const own = [{ day: '2026-12-15', price: 10, volume: 150 }];
  assert.equal(longerRecord('1', own, '2', [swept('2026-12-16', 10), swept('2026-12-17', 10)]).id, '1');
});

test('many price histories come in one read, the same as the product page reads them one by one', async () => {
  const asked: string[] = [];
  const sql = async (parts: TemplateStringsArray) => {
    const text = parts.join('?');
    asked.push(text);
    if (/FROM product_volume_snapshots/.test(text)) return [{ product_id: '1', day: '2026-12-18', price: '10.00', volume: '100' }];
    return /FROM swept_prices/.test(text) ? [{ product_id: '1', day: '2026-12-18', price: '12.00', volume: null }, { product_id: '2', day: '2026-12-17', price: '7.50', volume: null }] : [];
  };
  const found = (await readPriceHistories(sql, ['1', '2', '3'], 'il'))!;
  assert.deepEqual(found.get('1'), [{ day: '2026-12-18', price: 10, volume: 100 }]);
  assert.deepEqual(found.get('2'), [swept('2026-12-17', 7.5)]);
  assert.deepEqual(found.get('3'), []);
  assert.equal(asked.filter((q) => /SELECT product_id/.test(q)).length, 2);
  assert.equal((await readPriceHistories(sql, [], 'il'))!.size, 0);
  assert.equal(await readPriceHistories((async () => { throw new Error('down'); }) as any, ['1'], 'il'), null);
});
