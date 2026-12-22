import { test } from 'node:test';
import assert from 'node:assert/strict';

import { hubFallbackCopy, starterCopy, type HubFallback } from '../lib/starter-deals';
import { hubCache, loadHubFallback, loadStarter } from '../lib/starter-load';
import { feedCopy } from '../lib/feed-copy';
import { trendCopy } from '../lib/trend-page-copy';
import type { Pick } from '../lib/picks';
import { stripTrailingStars } from '../lib/clean-path';
import { catalogueThumbs, giftThumbs, GIFT_THUMBS_POOL } from '../lib/gift-thumbs';
import { pageType } from '../lib/analytics';
import { BEACON_SURFACES } from '../lib/discovery-beacon';
import { GAME_COPY, GAME_PROMO, TREND_TILE } from '../lib/game-copy';

test('empty-page and game copy exists in all seven site languages', () => {
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it', 'ru']) {
    assert.ok(starterCopy(lang).heading, lang);
    assert.ok(GAME_COPY[lang] && GAME_PROMO[lang] && TREND_TILE[lang], lang);
  }
});

const pick = (over: Partial<Pick>): Pick => ({
  productId: '1', title: `Item ${over.productId}`, imageUrl: 'i.jpg', price: 5, currency: 'ILS', rating: 98, volume: 900, category: 'c',
  reason: 'bestseller', score: 50, perDay: 12, recentPerDay: 12.4, surge: 1, spanDays: 12, priceNow: 5, priceMedian: 5, dropPct: 0, asOf: '2026-12-14', ...over,
});
const sellers = (n: number, over: Partial<Pick> = {}) => Array.from({ length: n }, (_, i) => pick({ productId: `s${i}`, ...over }));
/** The product page's price for each id; ids left out answer nothing. */
const prices = (map: Record<string, number>) => async (id: string) => (id in map ? map[id] : id.startsWith('s') || id.startsWith('r') ? 5 : undefined);
// Two products whose recorded price was far below the price on their own page.
const IL = pick({ productId: '1005006982902090', reason: 'price_drop', price: 4.15, priceNow: 4.15, priceMedian: 9.85, dropPct: 58 });
const EU = pick({ productId: '1005007822592273', reason: 'price_drop', price: 2.17, priceNow: 2.17, priceMedian: 4.37, dropPct: 50 });
const REAL = pick({ productId: 'drop1', reason: 'price_drop', price: 8, priceNow: 8, priceMedian: 12, dropPct: 33 });
const ids = (cards: Array<{ productId: string }>) => cards.map((c) => c.productId);

test('a recorded drop the product page does not show is never offered as a drop', async () => {
  const lookup = prices({ [IL.productId]: 10.01, [EU.productId]: 4.37, drop1: 9 });
  for (const load of [loadStarter, loadHubFallback]) {
    const r = await load('il', 8, { pool: async () => [IL, EU, REAL, ...sellers(5)], lookup });
    assert.equal(r.checked, true);
    assert.ok(!ids(r.cards).includes(IL.productId) && !ids(r.cards).includes(EU.productId));
    const drop = r.cards.find((c) => c.productId === 'drop1');
    assert.deepEqual([drop?.price, drop?.badge, drop?.usual], [9, '−25%', 12], 'a real drop is measured against the live price');
    assert.deepEqual(r.cards.filter((c) => c.tone === 'drop' || c.usual || c.badge).map((c) => c.productId), ['drop1']);
  }
});

test('without confirmed prices no card carries a drop', async () => {
  const pool = async () => [IL, EU, REAL, ...sellers(5)];
  const down = [async () => { throw new Error('down'); }, () => new Promise<undefined>(() => {})];
  for (const lookup of down) {
    for (const load of [loadStarter, loadHubFallback]) {
      const r = await load('il', 8, { pool, lookup, priceMs: 20 });
      assert.equal(r.checked, false);
      assert.deepEqual(ids(r.cards), ['s0', 's1', 's2', 's3', 's4']);
      assert.ok(r.cards.every((c) => c.tone === 'hot' && !c.badge && !c.usual));
    }
  }
  const one = await loadStarter('il', 8, { pool, lookup: prices({}) });
  assert.equal(one.checked, true);
  assert.deepEqual(ids(one.cards), ['s0', 's1', 's2', 's3', 's4'], 'a drop whose own lookup failed is left out');
});

test('the hub is called rising only when every product on it is', async () => {
  const rising = Array.from({ length: 5 }, (_, i) => pick({ productId: `r${i}`, reason: 'surging', surge: 3 }));
  let reads = 0;
  const pool = (list: Pick[]) => async () => { reads += 1; return list; };
  const a = await loadHubFallback('eu', 8, { pool: pool([...sellers(4), ...rising]), lookup: prices({}) });
  assert.deepEqual([a.mode, ids(a.cards)], ['rising', ['r0', 'r1', 'r2', 'r3', 'r4']]);
  const b = await loadHubFallback('eu', 8, { pool: pool([...sellers(4), rising[0]]), lookup: prices({}) });
  assert.equal(b.mode, 'picks');
  const c = await loadHubFallback('eu', 8, { pool: pool([]), lookup: prices({}) });
  assert.deepEqual([c.mode, c.cards], ['empty', []]);
  assert.equal(reads, 3, 'one read per request');
});

test('a slow or failed picks read gives up at its cap', async () => {
  const started = Date.now();
  const slow = await loadHubFallback('eu', 8, { pool: () => new Promise(() => {}), poolMs: 20 });
  assert.equal(slow.mode, 'empty');
  assert.ok(Date.now() - started < 1000);
  assert.equal((await loadHubFallback('eu', 8, { pool: async () => { throw new Error('down'); } })).mode, 'empty');
});

test('a failed trend page read is cached for a minute, whatever the hub shows instead', () => {
  const seconds = (h: string) => Number(/s-maxage=(\d+)/.exec(h)?.[1]);
  assert.equal(hubCache({ pages: 0, failed: true, checked: true }), 'public, s-maxage=60, must-revalidate');
  assert.equal(seconds(hubCache({ pages: 0, failed: false, checked: false })), 60);
  assert.equal(seconds(hubCache({ pages: 0, failed: false, checked: true })), 600);
  assert.equal(seconds(hubCache({ pages: 4, failed: false, checked: true })), 3600);
});

test('hub copy without trend pages is written in each language and promises no pages', () => {
  const modes: HubFallback[] = ['rising', 'picks', 'empty'];
  for (const mode of modes) {
    const en = hubFallbackCopy('en', mode);
    for (const lang of ['he', 'fr', 'de', 'es', 'it', 'ru']) {
      const c = hubFallbackCopy(lang, mode);
      for (const k of ['title', 'description', 'h1', 'intro', 'all'] as const) assert.ok(c[k] && c[k] !== en[k], `${lang}.${mode}.${k}`);
      assert.notEqual(c.intro, trendCopy(lang).hubIntro);
      if (lang === 'ru') for (const k of ['title', 'description', 'h1', 'intro', 'all'] as const) assert.match(c[k], /[а-я]{4}/i, k);
    }
  }
});

test('Russian sales a day take the form the number needs', () => {
  const sold = feedCopy('ru').soldDay;
  const want: Record<number, string> = { 1: 'продажа', 3: 'продажи', 5: 'продаж', 11: 'продаж', 12: 'продаж', 21: 'продажа', 22: 'продажи', 25: 'продаж', 111: 'продаж', 1203: 'продажи' };
  for (const [n, word] of Object.entries(want)) assert.equal(sold(n, Number(n)), `в последнее время ${n} ${word} в день`);
});

test('clean path: trailing asterisks from chat formatting are removed, nothing else changes', () => {
  assert.equal(stripTrailingStars('/il/aliexpress-deals**'), '/il/aliexpress-deals');
  assert.equal(stripTrailingStars('/il/aliexpress-deals*'), '/il/aliexpress-deals');
  assert.equal(stripTrailingStars('/us/deals%2A%2A'), '/us/deals');
  assert.equal(stripTrailingStars('/il/aliexpress-deals'), null);
  assert.equal(stripTrailingStars('/us/product/123'), null);
  assert.equal(stripTrailingStars('/**'), null);
});

test('page type knows the game and the trend hub', () => {
  assert.equal(pageType('/us/game'), 'game');
  assert.equal(pageType('/il/game?ref=home_tile'), 'game');
  assert.equal(pageType('/eu/trend'), 'trend');
  assert.equal(pageType('/us/trend/some-slug'), 'trend');
  assert.equal(pageType('/us/trending'), 'trending');
});

test('the new rails are on the beacon allowlist', () => {
  for (const s of ['wishlist_starter', 'compare_starter', 'trend_risers', 'guide_closest']) {
    assert.ok((BEACON_SURFACES as readonly string[]).includes(s), s);
  }
});

test('gift thumbs: only products that pass the theme slot words, most ordered first, each product on one card', () => {
  const rows = [
    { product_id: '1', title: 'Retro digital camera vintage mini', image_url: 'c1.jpg', volume: 500, price: 5 },
    { product_id: '2', title: 'CCD compact camera retro', image_url: 'c2.jpg', volume: 300, price: 5 },
    { product_id: '3', title: 'Unrelated garden hose', image_url: 'h.jpg', volume: 900, price: 5 },
    { product_id: '4', title: 'Retro digital camera no image', image_url: '', volume: 800, price: 5 },
  ];
  const thumbs = giftThumbs(rows, 'us');
  assert.deepEqual(thumbs['retro-cameras'], ['c1.jpg', 'c2.jpg']);
  assert.deepEqual(giftThumbs([], 'us'), {});
  assert.deepEqual(giftThumbs(null, 'us'), {});
});

test('gift thumbs: one match per loaded catalogue, over a bounded number of products', () => {
  const NAMES: Record<string, string> = { a: 'Retro digital camera', b: 'CCD compact camera' };
  const camera = (id: string, volume: number) => ({ product_id: id, title: NAMES[id], image_url: `${id}.jpg`, volume, price: 5 });
  const filler = Array.from({ length: GIFT_THUMBS_POOL }, (_, i) => ({ product_id: `f${i}`, title: 'Garden hose', image_url: 'h.jpg', volume: 1000, price: 5 }));
  const deep = [camera('a', 1), camera('b', 1), ...filler];
  assert.equal(catalogueThumbs(deep, 'us')['retro-cameras'], undefined, 'products below the cut are not read');
  assert.equal(catalogueThumbs(deep, 'us'), catalogueThumbs(deep, 'us'));
  assert.deepEqual(catalogueThumbs([camera('a', 2000), camera('b', 1500), ...filler], 'us')['retro-cameras'], ['a.jpg', 'b.jpg']);
  assert.deepEqual(catalogueThumbs(null, 'us'), {});
});

test('gift thumbs: a product stored under two listing ids shows once, and a closed theme holds back no products', () => {
  const row = (product_id: string, title: string, photo: string, volume: number) => ({ product_id, title, image_url: `https://ae01.alicdn.com/kf/${photo}`, volume, price: 5 });
  const rows = [
    row('3256800000000001', 'Retro digital camera for kids with flash', 'A.jpg', 900),
    row('1005000000000001', 'Retro digital camera for kids with flash', 'A.jpg', 890),
    row('3', 'Retro digital camera kids flash new', 'B.jpg', 800),
    row('4', 'CCD compact camera', 'C.jpg', 100),
  ];
  assert.deepEqual(giftThumbs(rows, 'us')['retro-cameras'], [rows[0].image_url, rows[3].image_url]);
  const necklaces = [row('5', 'Custom name necklace', 'N.jpg', 9), row('6', 'Eternal rose gift box', 'R.jpg', 8)];
  assert.equal(giftThumbs(necklaces, 'us', 4, new Date('2026-12-14')).valentines, undefined);
  assert.equal(giftThumbs(necklaces, 'us', 4, new Date('2027-01-20')).valentines?.length, 2);
});

test('gift thumbs: the sections of a theme take turns, and starry nail stickers are no projector', () => {
  const row = (product_id: string, title: string, volume: number) => ({ product_id, title, image_url: `${product_id}.jpg`, volume, price: 5 });
  const rows = [
    row('nails', '10PCS Nail Art Foils Transfer Sticker Starry Sky Nail Wraps', 999),
    row('s1', 'Galaxy projector bedroom night lamp', 900),
    row('s2', 'Astronaut projector kids room ceiling lights', 800),
    row('s3', 'Aurora projector music speaker', 700),
    row('m1', 'Android wifi home cinema projector 1080p', 10),
  ];
  assert.deepEqual(giftThumbs(rows, 'us', 3).projectors, ['m1.jpg', 's1.jpg', 's2.jpg']);
});

test('gift thumbs: wall hooks and printer paper are not camera gifts', () => {
  const row = (product_id: string, title: string) => ({ product_id, title, image_url: `${product_id}.jpg`, volume: 9, price: 5 });
  const rows = [row('hook', 'Adhesive wall hook photo frame hanger'), row('paper', 'Kids camera thermal paper rolls instant print'), row('c1', 'Retro digital camera'), row('c2', 'CCD compact camera')];
  assert.deepEqual(giftThumbs(rows, 'us')['retro-cameras'], ['c1.jpg', 'c2.jpg']);
});
