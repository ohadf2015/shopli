import './ali-env';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import regionApi from '../pages/api/region';
import { matchInRegion, type Listing, type MatchLookups } from '../lib/region-match';
import { regionHref } from '../lib/region-switch';
import { isSamePage } from '../lib/same-page';

const look = (more: Partial<MatchLookups> = {}): MatchLookups => ({
  sold: async () => true,
  listings: async () => [],
  english: async () => null,
  finds: async () => true,
  hasGuide: async () => false,
  hasTrend: async () => false,
  ...more,
});

test('changing region keeps the page that is open', () => {
  for (const [from, to, href] of [
    ['/il', 'us', '/us'],
    ['/il/gifts/for-her?utm_source=chatgpt.com', 'us', '/us/gifts/for-her'],
    ['/us/search?q=desk+lamp', 'uk', '/uk/search?q=desk+lamp'],
    ['/uk/trending#top', 'de', '/de/trending'],
    ['/us/product/1005001234567890', 'us', '/us/product/1005001234567890'],
    ['/deals?region=us', 'fr', '/deals?region=fr'],
    ['/us/product/1005001234567890?gclid=x', 'uk', '/api/region?to=uk&from=%2Fus%2Fproduct%2F1005001234567890'],
    ['/landed', 'us', '/api/region?to=us&from=%2Flanded'],
  ]) assert.equal(regionHref(from, to), href, `${from} to ${to}`);
});

const EN: Listing = { lang: 'en', title: 'Magnetic phone charger', category: 'Phones > Phone Accessories' };
const FOREIGN: Array<[string, Listing]> = [
  ['il', { lang: 'he', title: 'מטען מגנטי לטלפון', category: 'טלפונים' }],
  ['de', { lang: 'de', title: 'Magnetisches Handy-Ladegerät', category: 'Telefone' }],
  ['fr', { lang: 'fr', title: 'Chargeur magnétique pour téléphone', category: 'Téléphones' }],
];

test('a product not sold in the new region is never searched for in another language', async () => {
  for (const [from, listing] of FOREIGN) {
    const go = (to: string, more: Partial<MatchLookups> = {}) =>
      matchInRegion(`/${from}/product/1005001234567890`, to, look({ sold: async () => false, listings: async () => [listing], ...more }));
    assert.equal(await go('us'), '/us', `${from}: no title in English and nothing to match a collection on`);
    assert.equal(await go('us', { english: async () => EN }), '/us/search?q=Magnetic%20phone%20charger', from);
    assert.equal(await go('us', { english: async () => EN, finds: async () => false }), '/us/collection/phone-accessories', `${from}: no empty search`);
    assert.equal(await go('es', { english: async () => EN }), '/es/collection/phone-accessories', `${from}: Spain gets no English search`);
  }
  const toy: Listing = { lang: 'en', title: 'Squeaky plush ball dog toy', category: 'Home & Garden > Pet Products' };
  const toyPage = await matchInRegion('/il/product/1005001234567890', 'us', look({ sold: async () => false, listings: async () => [toy], finds: async () => false }));
  assert.ok(['/us', '/us/collection/pet'].includes(toyPage), toyPage);
  const [, german] = FOREIGN[1];
  assert.equal(await matchInRegion('/us/product/1005001234567890', 'de', look({ sold: async () => false, listings: async () => [EN, german] })), `/de/search?q=${encodeURIComponent(german.title)}`);
});

test('a page the other region does not have leads to the closest one', async () => {
  const id = '/us/product/1005001234567890';
  assert.equal(await matchInRegion(id, 'uk', look()), '/uk/product/1005001234567890');
  assert.equal(await matchInRegion(id, 'uk', look({ sold: async () => null })), '/uk/product/1005001234567890', 'a failed check is not a no');
  assert.equal(await matchInRegion(id, 'uk', look({ sold: async () => false, listings: async () => [EN] })), '/uk/search?q=Magnetic%20phone%20charger');
  assert.equal(await matchInRegion(id, 'uk', look({ sold: async () => false })), '/uk');
  assert.equal(await matchInRegion('/us/blog/some-guide', 'il', look({ hasGuide: async () => true })), '/il/blog/some-guide');
  for (const [from, to, dest] of [
    ['/us/blog/unknown-guide', 'il', '/il/blog'], ['/us/trend/some-trend', 'uk', '/uk/trend'], ['/us/compare/unknown', 'fr', '/fr/compare'],
    ['/us/winter/heated-vests', 'uk', '/uk/winter/heated-vests'], ['/us/winter/heated-vests', 'ru', '/ru/winter'],
    ['/il/weekly/2026-48', 'us', '/us/weekly/2026-48'], ['/il/weekly/2026-48', 'fr', '/fr/trending'],
    ['/il/aliexpress-deals', 'us', '/us/weekly'], ['/popcorn-pens/ideas', 'us', '/us/popcorn-pens/ideas'], ['/us/popcorn-pens', 'il', '/popcorn-pens'],
    ['/landed', 'us', '/us'], ['/us/no-such-page', 'uk', '/uk'], ['//evil.example', 'us', '/us'], ['/xx/product/1', 'us', '/us'],
  ]) assert.equal(await matchInRegion(from, to, look()), dest, `${from} to ${to}`);
});

test('nobody waits past the limit, and the best answer known by then is a real page', async () => {
  const never = () => new Promise<never>(() => {});
  const late = () => new Promise<never>((_, no) => setTimeout(() => no(new Error('late')), 80));
  const stray: unknown[] = [];
  const onStray = (e: unknown) => stray.push(e);
  process.on('unhandledRejection', onStray);
  const product = '/il/product/1005001234567890';
  for (const slow of [never, late]) {
    const all = { sold: slow, listings: slow, english: slow, finds: slow, hasGuide: slow, hasTrend: slow };
    const no = { ...all, sold: async () => false };
    for (const [from, more, dest] of [
      [product, all, '/us/product/1005001234567890'],
      [product, { ...no, listings: async () => [EN] }, '/us/collection/phone-accessories'],
      [product, { ...no, listings: async () => [], english: async () => EN }, '/us/collection/phone-accessories'],
      [product, no, '/us'],
      ['/il/blog/smart-home-beginners-guide', all, '/us/collection/smart-home'],
      ['/il/blog/unknown-guide', all, '/us/blog'],
      ['/il/trend/some-trend', all, '/us/trend'],
    ] as Array<[string, MatchLookups, string]>) {
      assert.equal(await matchInRegion(from, 'us', more, 40), dest, from);
    }
  }
  const t = Date.now();
  await matchInRegion(product, 'us', { sold: async () => false, listings: never, english: never, finds: never, hasGuide: never, hasTrend: never }, 500);
  assert.ok(Date.now() - t < 950, 'one wait for the whole switch, not one per lookup');
  await new Promise((r) => setTimeout(r, 150));
  process.off('unhandledRejection', onStray);
  assert.deepEqual(stray, []);
});

test('the region link only ever leads to one of our own regions', async () => {
  const call = async (query: Record<string, string>) => {
    const out: { status?: number; to?: string } = {};
    const res: any = { setHeader() {}, status(n: number) { out.status = n; return this; }, json() {}, redirect(n: number, to: string) { out.status = n; out.to = to; } };
    await regionApi({ query, headers: {}, method: 'GET' } as any, res);
    return out;
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => new Promise<never>(() => {});
  const t = Date.now();
  assert.deepEqual(await call({ to: 'uk', from: '/us/product/1005001234567890' }), { status: 307, to: '/uk/product/1005001234567890' });
  assert.ok(Date.now() - t < 3500, 'AliExpress never answers');
  globalThis.fetch = realFetch;
  assert.deepEqual(await call({ to: 'evil.example', from: '/us' }), { status: 400 });
  assert.deepEqual(await call({ to: 'uk', from: 'https://evil.example/us/product/1' }), { status: 307, to: '/uk' });
});

test('a link to the open page is told apart from one that leads somewhere', () => {
  const at = 'https://www.tryshopli.com/il?utm_source=chatgpt.com';
  assert.equal(isSamePage('https://www.tryshopli.com/il', at), true);
  assert.equal(isSamePage('https://www.tryshopli.com/il#faq', at), false);
  assert.equal(isSamePage('https://www.tryshopli.com/us', at), false);
  assert.equal(isSamePage('https://example.com/il', at), false);
  assert.equal(isSamePage('https://www.tryshopli.com/us/search?q=a', 'https://www.tryshopli.com/us/search?q=b'), false);
});
