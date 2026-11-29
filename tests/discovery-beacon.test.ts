import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BEACON_EVENTS, parseBeacon } from '../lib/discovery-beacon';

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const ev = (over: Record<string, unknown> = {}) => ({ t: 'i', s: 'home_drops', p: '1005007001', c: 'kitchen', pr: 12.5, d: 20, ...over });

test('a valid batch folds into one counter per surface, dim and key', () => {
  const rows = parseBeacon(JSON.stringify({ region: 'eu', events: [ev(), ev(), ev({ t: 'c' })] }), UA, 'DE')!;
  const get = (dim: string) => rows.find((r) => r.dim === dim)!;
  assert.deepEqual(
    { ...get('product') },
    { region: 'eu', country: 'DE', surface: 'home_drops', dim: 'product', key: '1005007001', impressions: 2, clicks: 1 }
  );
  assert.equal(get('category').key, 'kitchen');
  assert.equal(get('price_band').key, '10-30');
  assert.equal(get('discount_band').key, '10-25');
  assert.equal(get('device').key, 'mobile');
  assert.equal(rows.length, 5);
});

test('object bodies work and an unknown country is stored as XX, never an IP', () => {
  const rows = parseBeacon({ region: 'il', events: [ev({ c: undefined, pr: undefined, d: undefined })] }, UA, 'not-a-country')!;
  assert.ok(rows.every((r) => r.country === 'XX'));
  assert.deepEqual(rows.map((r) => r.dim).sort(), ['device', 'discount_band', 'product']);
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
    { region: 'eu', events: [ev({ c: 'x'.repeat(81) })] },
    { region: 'eu', events: [ev({ c: '<script>' })] },
    { region: 'eu', events: [ev({ pr: -1 })] },
    { region: 'eu', events: [ev({ d: 500 })] },
    { region: 'eu', events: [null] },
    '{not json',
    null,
  ];
  for (const b of bad) assert.equal(parseBeacon(b, UA, 'DE'), null, JSON.stringify(b)?.slice(0, 80));
});

test('bots and missing user agents are dropped', () => {
  const body = { region: 'eu', events: [ev()] };
  assert.equal(parseBeacon(body, 'Mozilla/5.0 (compatible; Googlebot/2.1)', 'US'), null);
  assert.equal(parseBeacon(body, 'Mozilla/5.0 HeadlessChrome/120.0', 'US'), null);
  assert.equal(parseBeacon(body, undefined, 'US'), null);
});
