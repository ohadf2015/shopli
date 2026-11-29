import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_EVENT_CAP, MAX_BEACON_EVENTS, dailyBudget, parseBeacon, type CatalogEntry } from '../lib/discovery-beacon';

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const CATALOG = new Map<string, CatalogEntry>([
  ['1005007001', { category: 'kitchen', price: 12.5, dropPct: 20 }],
  ['1005007002', { category: 'Home & Garden > Kitchen, Dining & Bar > ' + 'x'.repeat(150), price: 140, dropPct: 0 }],
]);
const ev = (over: Record<string, unknown> = {}) => ({ t: 'i', s: 'home_drops', p: '1005007001', ...over });
const parse = (body: unknown, budget = 100, country: unknown = 'DE') => parseBeacon(body, UA, country, CATALOG, budget);

test('a view and a click fold into one counter per dim, with bands taken from the catalog, not the client', () => {
  const out = parse(JSON.stringify({ region: 'eu', events: [ev({ c: 'lies', pr: 999, d: 90 }), ev({ t: 'c' })] }))!;
  const get = (dim: string) => out.rows.find((r) => r.dim === dim)!;
  assert.equal(out.accepted, 2);
  assert.deepEqual(
    { ...get('product') },
    { region: 'eu', country: 'DE', surface: 'home_drops', dim: 'product', key: '1005007001', impressions: 1, clicks: 1 }
  );
  assert.equal(get('category').key, 'kitchen');
  assert.equal(get('price_band').key, '10-30');
  assert.equal(get('discount_band').key, '10-25');
  assert.equal(get('device').key, 'mobile');
});

test('an inflate attempt counts one view and one click per card', () => {
  const events = [...Array.from({ length: 15 }, () => ev()), ...Array.from({ length: 15 }, () => ev({ t: 'c' }))];
  const out = parse({ region: 'eu', events })!;
  const p = out.rows.find((r) => r.dim === 'product')!;
  assert.deepEqual([p.impressions, p.clicks, out.accepted], [1, 1, 2]);
});

test('a click without its view in the same request is not counted', () => {
  const out = parse({ region: 'eu', events: [ev({ t: 'c' }), ev({ t: 'i', s: 'recent' })] })!;
  assert.ok(out.rows.every((r) => r.clicks === 0));
});

test('unknown product ids are dropped, known ones in the same batch kept', () => {
  const out = parse({ region: 'eu', events: [ev({ p: '999' }), ev({ p: '999', t: 'c' }), ev({ p: '1005007002' })] })!;
  assert.deepEqual(out.rows.filter((r) => r.dim === 'product').map((r) => r.key), ['1005007002']);
  assert.equal(out.rows.find((r) => r.dim === 'category')!.key.length, 80);
});

test('the per-request budget stops counting once spent, and the daily budget is per client and resets each day', () => {
  const out = parse({ region: 'eu', events: [ev(), ev({ s: 'recent' }), ev({ s: 'because' })] }, 2)!;
  assert.equal(out.accepted, 2);
  const b = dailyBudget();
  assert.equal(b.left('a', '2026-11-29'), DAILY_EVENT_CAP);
  b.spend('a', DAILY_EVENT_CAP);
  assert.equal(b.left('a', '2026-11-29'), 0);
  assert.equal(b.left('b', '2026-11-29'), DAILY_EVENT_CAP);
  assert.equal(b.left('a', '2026-11-30'), DAILY_EVENT_CAP);
});

test('an unknown country is stored as XX, never an IP', () => {
  assert.ok(parse({ region: 'il', events: [ev()] }, 100, '203.0.113.9')!.rows.every((r) => r.country === 'XX'));
});

test('anything outside the whitelist or bounds drops the whole batch', () => {
  const bad: unknown[] = [
    { region: 'xx', events: [ev()] },
    { region: 'eu', events: [] },
    { region: 'eu', events: Array.from({ length: MAX_BEACON_EVENTS + 1 }, () => ev()) },
    { region: 'eu', events: [ev({ s: 'admin' })] },
    { region: 'eu', events: [ev({ t: 'x' })] },
    { region: 'eu', events: [ev({ p: 'a'.repeat(41) })] },
    { region: 'eu', events: [ev({ p: "1'; drop table" })] },
    { region: 'eu', events: [null] },
    '{not json',
    null,
  ];
  for (const b of bad) assert.equal(parse(b), null, JSON.stringify(b)?.slice(0, 80));
});

test('bots and missing user agents are dropped', () => {
  const body = { region: 'eu', events: [ev()] };
  assert.equal(parseBeacon(body, 'Mozilla/5.0 (compatible; Googlebot/2.1)', 'US', CATALOG, 100), null);
  assert.equal(parseBeacon(body, 'Mozilla/5.0 HeadlessChrome/120.0', 'US', CATALOG, 100), null);
  assert.equal(parseBeacon(body, undefined, 'US', CATALOG, 100), null);
});
