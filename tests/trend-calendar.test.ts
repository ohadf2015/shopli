import test from 'node:test';
import assert from 'node:assert/strict';
import { getTrendCategories, getUpcomingCategories, inWindow } from '../lib/trend-calendar';

const on = (m: number, d: number) => new Date(Date.UTC(2026, m - 1, d));
const keys = (region: string, date: Date) => getTrendCategories(region, date).map((c) => c.key);

test('inWindow handles a window that wraps past 31 December', () => {
  const winter: [number, number][] = [[11, 15], [2, 28]];
  assert.equal(inWindow(on(12, 25), winter[0], winter[1]), true);
  assert.equal(inWindow(on(1, 10), winter[0], winter[1]), true);
  assert.equal(inWindow(on(11, 20), winter[0], winter[1]), true);
  assert.equal(inWindow(on(6, 1), winter[0], winter[1]), false);
});

test('inWindow is inclusive at both ends', () => {
  assert.equal(inWindow(on(5, 1), [5, 1], [9, 10]), true);
  assert.equal(inWindow(on(9, 10), [5, 1], [9, 10]), true);
  assert.equal(inWindow(on(9, 11), [5, 1], [9, 10]), false);
});

test('the frozen-calendar bug stays fixed: no Halloween in August, no Summer in January', () => {
  assert.ok(!keys('eu', on(8, 8)).includes('halloween'));
  assert.ok(keys('eu', on(10, 20)).includes('halloween'));
  assert.ok(!keys('eu', on(1, 15)).includes('summer'));
  assert.ok(keys('eu', on(7, 1)).includes('summer'));
});

test('holidays are region-specific', () => {
  // Halloween is not an Israeli shopping season; Purim and the autumn holidays are.
  assert.ok(!keys('il', on(10, 20)).includes('halloween'));
  assert.ok(keys('il', on(10, 5)).includes('high-holidays'));
  assert.ok(keys('il', on(3, 1)).includes('purim'));
  assert.ok(!keys('de', on(3, 1)).includes('purim'));
  assert.ok(!keys('de', on(10, 5)).includes('high-holidays'));
});

test('in-season categories outrank evergreen ones', () => {
  const blackFriday = keys('eu', on(11, 20));
  assert.equal(blackFriday[0], 'black-friday', `expected black-friday first, got ${blackFriday[0]}`);
});

test('there is always a full page, even in a calendar gap', () => {
  for (const region of ['il', 'eu', 'us', 'de', 'ru']) {
    for (let m = 1; m <= 12; m++) {
      const got = getTrendCategories(region, on(m, 15));
      assert.ok(got.length >= 7, `${region} month ${m}: only ${got.length} categories`);
      assert.equal(new Set(got.map((c) => c.key)).size, got.length, `${region} month ${m}: duplicate keys`);
      for (const c of got) assert.ok(c.keywords.length > 0 && c.label.en, `${region}: ${c.key} malformed`);
    }
  }
});

test('every category has a Hebrew label — /il is the traffic', () => {
  for (let m = 1; m <= 12; m++) {
    for (const c of getTrendCategories('il', on(m, 15))) {
      assert.ok(c.label.he?.trim(), `${c.key} has no he label`);
    }
  }
});

test('holiday windows: Hanukkah in Israel, Christmas in the west, Valentine everywhere', () => {
  assert.ok(keys('il', on(12, 1)).includes('hanukkah'));
  assert.ok(!keys('us', on(12, 1)).includes('hanukkah'));
  assert.ok(keys('us', on(12, 10)).includes('christmas'));
  assert.ok(!keys('il', on(12, 10)).includes('christmas'));
  assert.ok(!keys('ru', on(12, 10)).includes('christmas'));
  assert.ok(!keys('us', on(12, 26)).includes('christmas'));
  for (const r of ['il', 'us', 'de']) assert.ok(keys(r, on(2, 1)).includes('valentines'));
  assert.ok(!keys('us', on(2, 15)).includes('valentines'));
});

test('the sweep reaches a season before it opens, without displacing a shown category', () => {
  const dec14 = on(12, 14);
  const ahead = (region: string, date: Date) => getUpcomingCategories(region, 28, date).map((c) => c.key);
  assert.ok(!keys('eu', dec14).includes('valentines'));
  assert.deepEqual(ahead('us', dec14), ['valentines', 'lunar-new-year']);
  assert.deepEqual(ahead('il', dec14), ['valentines']);
  assert.ok(!ahead('us', on(1, 5)).includes('valentines'), 'an open season is already in the main list');
  assert.ok(keys('us', on(1, 5)).includes('valentines'));
});

test('Lunar New Year decor shows from January until the latest date the festival can fall on', () => {
  assert.ok(!keys('uk', on(1, 4)).includes('lunar-new-year'));
  assert.ok(keys('uk', on(2, 6)).includes('lunar-new-year'));
  assert.ok(keys('uk', on(2, 20)).includes('lunar-new-year'));
  assert.ok(!keys('uk', on(2, 21)).includes('lunar-new-year'));
  assert.ok(!keys('il', on(2, 6)).includes('lunar-new-year'));
});
