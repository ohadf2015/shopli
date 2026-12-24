import './ali-env';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import regionApi from '../pages/api/region';
import { matchInRegion, type MatchLookups } from '../lib/region-match';
import { regionHref } from '../lib/region-switch';
import { isSamePage } from '../lib/same-page';

const look = (more: Partial<MatchLookups> = {}): MatchLookups => ({
  sold: async () => true,
  title: async () => null,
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

test('a page the other region does not have leads to the closest one', async () => {
  const id = '/us/product/1005001234567890';
  assert.equal(await matchInRegion(id, 'uk', look()), '/uk/product/1005001234567890');
  assert.equal(await matchInRegion(id, 'uk', look({ sold: async () => null })), '/uk/product/1005001234567890', 'a failed check is not a no');
  assert.equal(await matchInRegion(id, 'uk', look({ sold: async () => false, title: async () => 'Steel garlic press' })), '/uk/search?q=Steel%20garlic%20press');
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

test('the region link only ever leads to one of our own regions', async () => {
  const call = async (query: Record<string, string>) => {
    const out: { status?: number; to?: string } = {};
    const res: any = { setHeader() {}, status(n: number) { out.status = n; return this; }, json() {}, redirect(n: number, to: string) { out.status = n; out.to = to; } };
    await regionApi({ query, headers: {}, method: 'GET' } as any, res);
    return out;
  };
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
