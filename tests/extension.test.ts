import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REGIONS } from '../lib/regions';
import { otherListingId } from '../lib/aliexpress';
import { longerRecord } from '../lib/price-check-live';
import { priceCheck } from '../lib/agent';

const dir = join(process.cwd(), 'extension/chrome');
const H = require(join(dir, 'history.js'));
const read = (f: string) => readFileSync(join(dir, f), 'utf8');

const TODAY = '2026-12-19';
const ID = '3256806824341332';
const day = (ago: number) => new Date(Date.parse(TODAY) - ago * 86400000).toISOString().slice(0, 10);
const answer = (price: number, prices: Array<[number, number]>, extra = {}) => ({
  ok: true,
  product: { id: ID, price, currency: 'USD' },
  history: prices.map(([ago, p]) => ({ day: day(ago), price: p, volume: 1 })),
  ...extra,
});

test('extension: product number from every item address', () => {
  assert.equal(H.itemId(`/item/${ID}.html`), ID);
  assert.equal(H.itemId(`/item/Some-chair/${ID}.html`), ID);
  assert.equal(H.itemId('/item/abc.html'), null);
  assert.equal(H.itemId(`/store/${ID}`), null);
});

test('extension: delivery country picks the region, and a country without prices picks none', () => {
  const at = (c: string, host = 'www.aliexpress.com') => H.market(`a=1; aep_usuc_f=site=glo&c_tp=USD&region=${c}&b_locale=en_US; b=2`, host);
  assert.deepEqual(at('IL'), { region: 'il', country: 'IL' });
  assert.equal(at('UK').region, 'uk');
  assert.equal(at('PL').region, 'eu');
  assert.deepEqual(at('BR', 'es.aliexpress.com'), { region: null, country: 'BR' });
  assert.deepEqual(at('RU'), { region: null, country: 'RU' });
  assert.equal(H.market('', 'he.aliexpress.com').region, 'il');
  assert.equal(H.market('', 'www.aliexpress.us').region, 'us');
  assert.deepEqual(H.REGION_AREA, Object.fromEntries(Object.entries(REGIONS).filter(([k]) => k !== 'ru').map(([k, r]) => [k, r.defaultShipTo])));
});

test('extension: viewing a page reads the record without adding to it', () => {
  assert.match(H.checkUrl(ID, 'us', false), /&watch=0$/);
  assert.doesNotMatch(H.checkUrl(ID, 'us', true), /watch/);
});

test('extension: the sentence matches the days the chart draws', () => {
  const steady: Array<[number, number]> = [[6, 10], [5, 10], [4, 12], [3, 10], [2, 11], [1, 10]];
  assert.equal(H.summarize(answer(9, steady), TODAY).kind, 'lowest');
  assert.equal(H.summarize(answer(13, steady), TODAY).kind, 'highest');
  // Just under the top is not the top: the figures beside the sentence would contradict it.
  assert.equal(H.summarize(answer(11.95, steady), TODAY).kind, 'between');
  const between = H.summarize(answer(11, steady), TODAY);
  assert.deepEqual([between.kind, between.abovePct, between.low, between.high, between.readings], ['between', 10, 10, 12, 7]);
  assert.equal(H.summarize(answer(10.1, steady.map(([d]) => [d, 10])), TODAY).kind, 'flat');
  // A price from before the window must not decide the answer.
  const old = H.summarize(answer(9, [...steady, [14, 5], [40, 4]]), TODAY);
  assert.equal(old.kind, 'lowest');
  assert.equal(old.low, 9);
  assert.equal(H.summarize(answer(9, [[13, 5], ...steady]), TODAY).low, 5);
});

test('extension: too few, old, missing and unreadable records are told apart', () => {
  assert.equal(H.summarize(answer(9, [[2, 10], [1, 10], [0, 9]]), TODAY).kind, 'few');
  const first = H.summarize(answer(9, [[0, 9]]), TODAY);
  assert.deepEqual([first.kind, first.readings], ['few', 1]);
  assert.equal(H.summarize(answer(9, [[20, 10]]), TODAY).kind, 'older');
  assert.equal(H.summarize(answer(9, []), TODAY).kind, 'none');
  assert.equal(H.summarize(answer(9, [], { historyUnavailable: true }), TODAY).kind, 'failed');
  for (const bad of [null, {}, { ok: false }, answer(NaN, []), { ...answer(9, []), history: 'x' }, { ok: true, product: { id: '"><img>', price: 1, currency: 'USD' }, history: [] }])
    assert.equal(H.summarize(bad, TODAY).kind, 'failed');
  assert.equal(H.summarize(answer(9, [[1, -5], [2, NaN]]), TODAY).kind, 'none');
});

test('extension: chart positions stay inside the box and long gaps are marked', () => {
  const s = H.summarize(answer(9, [[13, 20], [12, 18], [5, 10], [4, 10]]), TODAY);
  const { dots, lines } = H.plot(s.points, TODAY, 268, 84, 8);
  assert.equal(dots[0].x, 8);
  assert.equal(dots[dots.length - 1].x, 260);
  for (const d of dots) assert.ok(d.x >= 8 && d.x <= 260 && d.y >= 8 && d.y <= 76);
  assert.deepEqual(lines.map((l: any) => l.gap), [false, true, false, true]);
});

test('extension: asks for no permissions, runs only on product pages, and builds no markup from text', () => {
  const m = JSON.parse(read('manifest.json'));
  for (const k of ['permissions', 'host_permissions', 'optional_permissions', 'background']) assert.equal(m[k], undefined, k);
  assert.deepEqual(m.content_scripts.flatMap((c: any) => c.matches), ['https://*.aliexpress.com/item/*', 'https://*.aliexpress.us/item/*']);
  const code = read('panel.js') + read('history.js');
  assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function|\/api\/go|buyUrl/);
});

test('extension: every language has every text, with the same blanks', () => {
  const langs = readdirSync(join(dir, '_locales'));
  assert.deepEqual(langs.sort(), [...new Set(Object.values(REGIONS).map((r) => r.lang))].sort());
  const texts = (l: string) => JSON.parse(read(`_locales/${l}/messages.json`));
  const en = texts('en');
  const blanks = (s: string) => (s.match(/\$\d/g) || []).sort().join();
  for (const l of langs) {
    const own = texts(l);
    assert.deepEqual(Object.keys(own), Object.keys(en), l);
    for (const k of Object.keys(en)) assert.equal(blanks(own[k].message), blanks(en[k].message), `${l}.${k}`);
    assert.ok(own.description.message.length <= 132, l);
    assert.equal(own.lang.message, l);
  }
});

test('price check: finds the record under either listing number, and says when it could not be read', async () => {
  assert.equal(otherListingId('1005007010656084'), ID);
  assert.equal(otherListingId(ID), '1005007010656084');
  const points = [{ day: '2026-12-18', price: 3, volume: 1 }];
  assert.deepEqual(longerRecord('1', [], '2', points), { id: '2', points });
  assert.deepEqual(longerRecord('1', points, '2', null), { id: '1', points });
  assert.deepEqual(longerRecord('1', [], '2', []), { id: '1', points: [] });
  assert.deepEqual(longerRecord('1', null, '2', []), { id: '1', points: null });
  assert.deepEqual(longerRecord('1', [], '2', null), { id: '1', points: null });

  const product: any = { id: '1005007010656084', title: 'Toy', price: 3, currency: 'USD', rating: 95, volume: 5 };
  const found = await priceCheck(product.id, 'us', { getProduct: async () => product, getHistory: async () => points, recordId: () => ID });
  assert.ok(found.ok && found.product.id === ID && found.product.url.includes(ID) && !found.historyUnavailable && !('recording' in found));
  const down = await priceCheck(product.id, 'us', { getProduct: async () => product, getHistory: async () => null, watch: async () => false });
  assert.ok(down.ok && down.historyUnavailable && down.recording === false && down.history.length === 0);
});
