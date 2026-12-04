import { isHebrewRootPath } from '../lib/regions';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPopcornPen, pickSets } from '../lib/popcorn';

test('keeps popcorn pen sets and drops other pens and body paint', () => {
  assert.ok(isPopcornPen('עטי פופקורן תלת-ממדיים, 6 צבעים'));
  assert.ok(isPopcornPen('12 צבעים טושים לאפקט פופקורן'));
  assert.ok(!isPopcornPen('24 צבעים עטי נצנצים עם קצה כפול'));
  assert.ok(!isPopcornPen('12 טושים לצביעת גוף, אפקט נפוח'));
  assert.ok(!isPopcornPen('מכונת פופקורן ביתית'));
});

test('keeps the most ordered twin and drops a price far above the rest', () => {
  const p = (title: string, volume: number, price = 25) => ({ title, volume, price });
  const picked = pickSets([p('twin', 10), p('a', 800), p('b', 700), p('c', 600), p('d', 500), p('twin', 2000), p('dear', 5000, 92)]);
  assert.deepEqual(picked.map((x) => x.volume), [2000, 800, 700, 600]);
});

test('only the Hebrew root pages are served right to left', () => {
  assert.ok(isHebrewRootPath('/popcorn-pens/ideas') && isHebrewRootPath('/landed'));
  assert.ok(!isHebrewRootPath('/how-to-temu-israel'));
});
