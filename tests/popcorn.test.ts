import { isHebrewRootPath } from '../lib/regions';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPopcornPen, pickSet } from '../lib/popcorn';

test('keeps popcorn pen sets and drops other pens and body paint', () => {
  assert.ok(isPopcornPen('עטי פופקורן תלת-ממדיים, 6 צבעים'));
  assert.ok(isPopcornPen('12 צבעים טושים לאפקט פופקורן'));
  assert.ok(!isPopcornPen('24 צבעים עטי נצנצים עם קצה כפול'));
  assert.ok(!isPopcornPen('12 טושים לצביעת גוף, אפקט נפוח'));
  assert.ok(!isPopcornPen('מכונת פופקורן ביתית'));
});

test('picks the best reviewed set, not the dearest or a lone five stars', () => {
  const p = (id: string, volume: number, averageStars: number, n: number, price = 22) =>
    ({ id, volume, price, reviews: { averageStars, ratingCount: n, writtenCount: n } });
  const found = [p('popular', 2000, 3.9, 88), p('good', 1900, 4.8, 24), p('lone', 50, 5, 1), p('dear', 900, 5, 99, 92)];
  assert.equal(pickSet(found)!.id, 'good');
  assert.equal(pickSet(found.map((x) => ({ ...x, reviews: null })))!.id, 'popular');
  assert.equal(pickSet([]), null);
});

test('only the Hebrew root pages are served right to left', () => {
  assert.ok(isHebrewRootPath('/popcorn-pens/ideas') && isHebrewRootPath('/landed'));
  assert.ok(!isHebrewRootPath('/how-to-temu-israel'));
});
