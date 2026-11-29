import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeCampaigns,
  campaignWindow,
  curatePool,
  deniedCategory,
  nextCampaign,
  parseCampaigns,
  salesCacheControl,
  secondsToNextBoundary,
} from '../lib/campaigns';
import { mapPromoProduct } from '../lib/aliexpress';
import { outHref, goTarget } from '../lib/out-link';
import { saleName } from '../lib/sales-copy';

const at = (iso: string) => Date.parse(iso);
const PROMOS = [
  '1119-1129 Black/Super Friday - Bestsellers',
  '1119-1129 Black/Super Friday - Big Save',
  '1119-1129 Black/Super Friday - Top Brands',
  '1130-1203 Cyber Monday - Bestsellers',
  '1130-1203 Cyber Monday - Top Brands',
  'AEB_Fashion 1119-1129 - Bestsellers',
  'DS_CyberMondayEssentials',
  'ConnexityDE',
];

test('only MMDD-MMDD shopper campaigns are read, grouped with their pools in order', () => {
  const all = parseCampaigns([...PROMOS].reverse(), at('2026-11-25T12:00:00Z'));
  assert.deepEqual(all.map((c) => c.name), ['Black/Super Friday', 'Cyber Monday']);
  assert.deepEqual(all[0].pools.map((p) => p.kind), ['bestsellers', 'bigsave', 'brands']);
  assert.equal(all[0].pools[1].promoName, '1119-1129 Black/Super Friday - Big Save');
});

test('a sale is active through the whole of its last day, and expired after it', () => {
  const lastDay = at('2026-11-29T23:59:59Z');
  const after = at('2026-11-30T00:00:00Z');
  assert.deepEqual(activeCampaigns(parseCampaigns(PROMOS, lastDay), lastDay).map((c) => c.name), ['Black/Super Friday']);
  assert.deepEqual(activeCampaigns(parseCampaigns(PROMOS, after), after).map((c) => c.name), ['Cyber Monday']);
  const later = at('2026-12-10T00:00:00Z');
  assert.deepEqual(activeCampaigns(parseCampaigns(PROMOS, later), later), []);
  assert.equal(nextCampaign(parseCampaigns(PROMOS, later), later), null, 'next year\'s copy is too far away to call upcoming');
});

test('the next sale is the one that starts soonest', () => {
  const now = at('2026-11-29T15:00:00Z');
  const next = nextCampaign(parseCampaigns(PROMOS, now), now);
  assert.equal(next?.name, 'Cyber Monday');
  assert.equal(next?.startMs, at('2026-11-30T00:00:00Z'));
  assert.equal(secondsToNextBoundary(parseCampaigns(PROMOS, now), now), 9 * 3600);
});

test('a December to January sale wraps the year in both directions', () => {
  const name = '1226-0105 New Year - Bestsellers';
  const dec = campaignWindow(name, at('2026-12-28T00:00:00Z'));
  assert.equal(dec?.startMs, at('2026-12-26T00:00:00Z'));
  assert.equal(dec?.endMs, at('2027-01-06T00:00:00Z'));
  const jan = campaignWindow(name, at('2027-01-03T00:00:00Z'));
  assert.equal(jan?.startMs, at('2026-12-26T00:00:00Z'));
  const before = campaignWindow(name, at('2026-12-20T00:00:00Z'));
  assert.equal(before?.startMs, at('2026-12-26T00:00:00Z'), 'upcoming this December, not last year\'s');
});

test('names that are not dates parse to nothing', () => {
  assert.equal(campaignWindow('1399-1402 Bad - Bestsellers', Date.now()), null);
  assert.equal(campaignWindow('Christmas-Selectedgoods2023', Date.now()), null);
});

test('the CDN never holds the page past a sale boundary', () => {
  assert.equal(salesCacheControl(120), 'public, s-maxage=120, stale-while-revalidate=0');
  assert.equal(salesCacheControl(1000), 'public, s-maxage=900, stale-while-revalidate=100');
  assert.equal(salesCacheControl(86400), 'public, s-maxage=900, stale-while-revalidate=600');
});

const item = (id: string, over: Record<string, unknown> = {}) => ({
  id, sku: '', title: `Product ${id} with a distinct name`, rating: 97, volume: 2000, categoryIds: ['44', '100000306'], ...over,
});

test('curation keeps rated, ordered items and puts the featured bar first', () => {
  const out = curatePool([
    item('a', { volume: 300 }),
    item('b', { rating: 93.9 }),
    item('c', { volume: 50 }),
    item('d', { rating: 0, volume: 0 }),
    item('e'),
  ], new Set());
  assert.deepEqual(out.map((p) => p.id), ['e', 'a']);
});

test('curation drops B2B, industrial, medical and adult listings', () => {
  assert.equal(deniedCategory(item('x', { categoryIds: ['202216001', '100007188'] })), true);
  assert.equal(deniedCategory(item('x', { categoryIds: ['66', '201248902'] })), true);
  assert.equal(deniedCategory(item('x', { categoryIds: ['509', '201084002'] })), true);
  assert.equal(deniedCategory(item('x', { title: 'Wireless Vibrator for Women' })), true);
  assert.equal(deniedCategory(item('x', { title: 'Sexy satin dress' })), false);
  assert.equal(deniedCategory(item('x')), false);
});

test('curation dedupes across pools and caps each pool', () => {
  const seen = new Set<string>();
  const first = curatePool([item('a'), item('b')], seen);
  const second = curatePool([item('a'), item('z', { title: 'Product b with a distinct name, new color' }), item('c')], seen);
  assert.deepEqual(first.map((p) => p.id), ['a', 'b']);
  assert.deepEqual(second.map((p) => p.id), ['c']);
  const many = Array.from({ length: 30 }, (_, i) => item(String(i), { title: `Item number ${i} unique` }));
  assert.equal(curatePool(many, new Set()).length, 12);
});

test('a promo product keeps its s.click promotion link and every buy href goes through /api/go to it', () => {
  const link = 'https://s.click.aliexpress.com/s/LXbM2abc';
  const p = mapPromoProduct({
    product_id: 1005007001,
    product_title: 'Baseus EP10 Pro ANC Earbuds',
    target_sale_price: '19.99',
    target_sale_price_currency: 'USD',
    product_detail_url: 'https://www.aliexpress.com/item/1005007001.html',
    promotion_link: link,
    evaluate_rate: '96.6%',
    lastest_volume: '13434',
    first_level_category_id: 44,
    second_level_category_id: 100000306,
  }, 'us');
  assert.equal(p.affiliateLink, link);
  assert.deepEqual(p.categoryIds, ['44', '100000306']);
  const href = outHref(p.affiliateLink);
  assert.match(href, /^\/api\/go\?u=https%3A%2F%2Fs\.click\.aliexpress\.com%2F/);
  assert.equal(goTarget(new URLSearchParams(href.split('?')[1]).get('u')), link);
});

test('sale names read naturally per language', () => {
  assert.equal(saleName('Black/Super Friday', 'en'), 'Black Friday');
  assert.equal(saleName('Black/Super Friday', 'he'), 'בלאק פריידי');
  assert.equal(saleName('Cyber Monday', 'ru'), 'Киберпонедельник');
  assert.equal(saleName('Mystery Week', 'de'), 'Mystery Week');
});
