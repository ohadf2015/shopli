import { isHebrewRootPath } from '../lib/regions';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPopcornPen, pickSet, withKnownSets } from '../lib/popcorn';
import { popcornPath } from '../lib/popcorn-path';
import { popcornCopy, TIME_ZONES } from '../lib/popcorn-copy';
import { REGIONS } from '../lib/regions';

test('keeps popcorn pen sets and drops other pens and body paint', () => {
  assert.ok(isPopcornPen('עטי פופקורן תלת-ממדיים, 6 צבעים'));
  assert.ok(isPopcornPen('12 צבעים טושים לאפקט פופקורן'));
  assert.ok(!isPopcornPen('24 צבעים עטי נצנצים עם קצה כפול'));
  assert.ok(!isPopcornPen('12 טושים לצביעת גוף, אפקט נפוח'));
  assert.ok(isPopcornPen('סט של 6/12 צבעים, טוש צבע תלת-ממדי'));
  assert.ok(!isPopcornPen('עט הדפסה תלת-ממדי'));
  assert.ok(!isPopcornPen('מכונת פופקורן ביתית'));
  assert.ok(!isPopcornPen('Magic Puffy Paint 3D Drawing Magic Canvas Sponge Foam Texture Magic Puffy Pens'));
  assert.ok(isPopcornPen('Set of 6/12 Colors Puffy Popcorn Pen 3D Art Marker'));
});

test('links only a set buyers do not complain about', () => {
  const p = (id: string, averageStars: number, n: number, low: number, price = 22) =>
    ({ id, price, reviews: { averageStars, ratingCount: n, writtenCount: n, histogram: { 1: low, 2: 0, 3: 0, 4: 0, 5: n - low } } });
  const found = [p('complaints', 4.9, 92, 15), p('good', 4.8, 24, 1), p('lone', 5, 1, 0), p('dear', 5, 99, 0, 92)];
  assert.equal(pickSet(found)!.id, 'good');
  assert.equal(pickSet([p('complaints', 4.1, 92, 15)]), null);
  assert.equal(pickSet(found.map((x) => ({ ...x, reviews: null }))), null);
});

test('a reviewed set the search missed is still picked, and is not counted twice under its US number', () => {
  const p = (id: string, written: number) =>
    ({ id, price: 5, reviews: { averageStars: 4.8, ratingCount: written, writtenCount: written, histogram: { 1: 0, 2: 0, 3: 0, 4: 0, 5: written } } });
  const known = [p('1005013455391109', 14)];
  assert.equal(pickSet([p('1005013714223625', 0)]), null);
  assert.equal(pickSet(withKnownSets([p('1005013714223625', 0)], known))!.id, '1005013455391109');
  assert.equal(withKnownSets([p('3256813269076357', 14)], known).length, 1);
});

test('only the Hebrew root pages are served right to left', () => {
  assert.ok(isHebrewRootPath('/popcorn-pens/ideas') && isHebrewRootPath('/landed') && isHebrewRootPath('/tiktok'));
  assert.ok(!isHebrewRootPath('/how-to-temu-israel'));
});

test('every region has a path and complete copy, with VAT only for Israel shipping', () => {
  assert.equal(popcornPath('il', '/ideas'), '/popcorn-pens/ideas');
  assert.equal(popcornPath('us'), '/us/popcorn-pens');
  for (const r of Object.values(REGIONS)) {
    const t = popcornCopy(r.lang);
    assert.ok(r.lang === 'en' || t !== popcornCopy('en'), r.lang);
    assert.equal(t.ideas.length, 6);
    assert.ok(r.defaultShipTo !== 'IL' || t.vatFaq, r.code);
    assert.ok(TIME_ZONES[r.code], r.code);
  }
});
