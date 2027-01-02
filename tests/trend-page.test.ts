import { runTrendPages } from '../lib/trend-page-run';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gateProblems,
  isDue,
  isTrendRegion,
  keptBody,
  topicProblems,
  localNameOk,
  mayReturn,
  nextPages,
  nextStatus,
  orderCandidates,
  ordersPerDay,
  pageFacts,
  rateShown,
  roomLeft,
  salesFrom,
  TREND_REGIONS,
  trendBuyHref,
  trendSlug,
  type TrendListing,
  type TrendPageBody,
} from '../lib/trend-page';
import { MATCH_VERSION } from '../lib/topic-match';
import { trendCopy, TREND_LANGS } from '../lib/trend-page-copy';
import { pickTop } from '../lib/trend-pick';
import { pickSet } from '../lib/popcorn';
import { sweepCategories, FEATURED_POOLS } from '../lib/hot-sweep';
import { videoPhrases, youtubeEnabled } from '../lib/youtube-trends';
import { trendSitemapUrls } from '../lib/trend-page-sitemap';
import { getRegion } from '../lib/regions';

const reviews = (avg = 4.8, n = 200, written = 40, low = 2) => ({
  averageStars: avg,
  ratingCount: n,
  writtenCount: written,
  histogram: { 1: low, 2: 0, 3: 2, 4: 20, 5: n - low - 22 } as Record<1 | 2 | 3 | 4 | 5, number>,
  praise: null,
  complaint: null,
  photos: [],
});

const listing = (id: string, over: Partial<TrendListing> = {}): TrendListing => ({
  id,
  title: `Heated vest ${id}`,
  price: 20,
  currency: 'USD',
  imageUrl: `https://ae01.alicdn.com/${id}.jpg`,
  affiliateLink: `https://s.click.aliexpress.com/e/_${id}`,
  volume: 1000,
  rating: 96,
  perDay: 3,
  trackedDays: 8,
  reviews: reviews(),
  ...over,
});

const body = (over: Partial<TrendPageBody> = {}): TrendPageBody => ({
  match: MATCH_VERSION,
  topic: 'heated vest',
  name: 'Heated Vest',
  region: 'us',
  listings: [listing('1000000001'), listing('1000000002'), listing('1000000003')],
  topPickId: '1000000001',
  priceHistory: [],
  ordersPerDay: [],
  checkedAt: '2026-12-08',
  source: 'radar',
  ...over,
});

test('slugs are ASCII and stable, with a hash for non-Latin topics', () => {
  assert.equal(trendSlug('Heated Vest'), 'heated-vest');
  assert.equal(trendSlug('Crème  brûlée torch!'), 'creme-brulee-torch');
  const he = trendSlug('אפוד מחומם');
  assert.match(he, /^trend-[0-9a-z]+$/);
  assert.equal(he, trendSlug('אפוד מחומם'));
});

test('orders per day come from consecutive readings at most three days apart', () => {
  const r = [
    { day: '2026-12-01', volume: 100 },
    { day: '2026-12-02', volume: 110 },
    { day: '2026-12-04', volume: 130 },
    { day: '2026-12-09', volume: 200 },
  ];
  assert.deepEqual(ordersPerDay(r), [
    { day: '2026-12-02', units: 10 },
    { day: '2026-12-04', units: 10 },
  ]);
  assert.deepEqual(salesFrom(r), { perDay: 10, trackedDays: 8 });
  assert.deepEqual(salesFrom(r.slice(0, 2)), { perDay: null, trackedDays: 1 });
});

test('a page passing every gate has no problems', () => {
  assert.deepEqual(gateProblems(body(), 'en'), []);
});

test('each gate names what is missing', () => {
  const has = (b: TrendPageBody, lang: string, word: string) => gateProblems(b, lang).some((p) => p.startsWith(word));
  assert.ok(has(body({ listings: [listing('1'), listing('2')] }), 'en', 'listings'));
  assert.ok(has(body({ topPickId: null }), 'en', 'top-pick'));
  assert.ok(has(body({ topPickId: '999' }), 'en', 'top-pick'));
  assert.ok(has(body({ listings: [1, 2, 3].map((i) => listing(String(i), { trackedDays: 5 })) }), 'en', 'tracked'));
  assert.ok(has(body({ listings: [1, 2, 3].map((i) => listing(String(i), { perDay: null })) }), 'en', 'tracked'));
  assert.ok(has(body({ listings: [1, 2, 3].map((i) => listing(String(i), { perDay: 1 })) }), 'en', 'selling'));
  assert.ok(has(body(), 'he', 'name'), 'an English name on a Hebrew page');
  assert.ok(has(body({ listings: [listing('1', { price: 0 }), listing('2'), listing('3')] }), 'en', 'listing'));
  assert.ok(has(body({ listings: [listing('1', { imageUrl: '' }), listing('2'), listing('3')] }), 'en', 'listing'));
});

test('a page sharing most listings with another live page is a duplicate', () => {
  const others = [{ slug: 'heated-jacket', topic: 'heated jacket', ids: ['1000000001', '1000000002', '9'] }];
  assert.ok(gateProblems(body(), 'en', others).some((p) => p.startsWith('duplicate')));
  assert.deepEqual(gateProblems(body(), 'en', [{ ...others[0], topic: 'heated vest' }]), [], 'itself is not a duplicate');
  assert.deepEqual(gateProblems(body(), 'en', [{ ...others[0], ids: ['1000000001', '8', '9'] }]), []);
});

test('every buy link goes through our redirect', () => {
  assert.equal(trendBuyHref(listing('1005001234567890')), '/api/go?id=1005001234567890');
  assert.equal(trendBuyHref(listing('1005001234567890', { affiliateLink: 'https://www.aliexpress.com/item/1005001234567890.html' })), '/api/go?id=1005001234567890');
  assert.equal(trendBuyHref(listing('1005001234567890', { affiliateLink: '' })), '/api/go?id=1005001234567890');
  assert.equal(trendBuyHref(listing('1005001234567890', { affiliateLink: 'https://example.com/x' })), '/api/go?id=1005001234567890');
});

test('a heading name is short, plain and in the page script', () => {
  assert.equal(localNameOk('Heated Vest', 'en'), true);
  assert.equal(localNameOk('Beheizte Weste', 'de'), true);
  assert.equal(localNameOk('אפוד מחומם', 'he'), true);
  assert.equal(localNameOk('אפוד LED', 'he'), false);
  assert.equal(localNameOk('אפוד מחומם', 'en'), false);
  assert.equal(localNameOk('Heated Vest 2026 Best Buy For Men Winter', 'en'), false);
  assert.equal(localNameOk('Vest: <b>', 'en'), false);
  assert.equal(localNameOk('', 'en'), false);
});

test('cadence: held pages go live only with room, live pages stay up unless the topic is no product', () => {
  const held = { status: 'held' as const, createdOn: '2026-12-01', liveOn: null, refreshedOn: '2026-12-07' };
  const live = { status: 'live' as const, createdOn: '2026-11-01', liveOn: '2026-11-10', refreshedOn: '2026-12-01' };
  const room = { today: 1, week: 5 };
  assert.equal(nextStatus(held, [], room, '2026-12-08'), 'live');
  assert.equal(nextStatus(held, [], { today: 0, week: 5 }, '2026-12-08'), 'held');
  assert.equal(nextStatus(held, [], { today: 2, week: 0 }, '2026-12-08'), 'held');
  assert.equal(nextStatus(held, ['tracked'], room, '2026-12-08'), 'held');
  assert.equal(nextStatus(held, ['tracked'], room, '2026-12-31'), 'retired');
  assert.equal(nextStatus(live, [], room, '2026-12-08'), 'live');
  assert.equal(nextStatus(live, ['selling'], room, '2026-12-08'), 'live');
  assert.equal(nextStatus(live, ['keyword: the topic does not name a product'], room, '2026-12-08'), 'retired');
  assert.equal(nextStatus({ ...live, status: 'retired' }, [], room, '2026-12-08'), 'retired');
  assert.equal(isDue(live, '2026-12-08'), true);
  assert.equal(isDue(live, '2026-12-05'), false);
  assert.equal(isDue(held, '2026-12-08'), true);
  assert.equal(isDue(held, '2026-12-07'), false);
});

test('at most two new live pages a day and ten a week per region', () => {
  assert.deepEqual(roomLeft([], '2026-12-08'), { today: 2, week: 10 });
  assert.deepEqual(roomLeft(['2026-12-08', '2026-12-08', '2026-12-03', null, '2026-11-01'], '2026-12-08'), { today: 0, week: 7 });
});

test('candidates: assistant landings first, then rising, then buyers only; skips taken and guide topics', () => {
  const out = orderCandidates({
    landed: ['Popcorn Pens', 'heated vest'],
    radar: [
      { topic: 'mini projector', score: 3, action: 'write' },
      { topic: 'heated vest', score: 9, action: 'write' },
      { topic: 'neck fan', score: 5, action: 'watch' },
      { topic: 'labubu', score: 8, action: 'refresh' },
      { topic: 'ice roller', score: 7, action: 'write' },
    ],
    taken: new Set(['mini-projector']),
    covered: (t) => t === 'popcorn pens',
  });
  assert.deepEqual(out.map((c) => [c.topic, c.source]), [
    ['heated vest', 'assistant-landing'],
    ['ice roller', 'radar'],
    ['neck fan', 'radar-buyers'],
  ]);
});

test('page facts are the recorded numbers', () => {
  const b = body({ listings: [listing('1', { price: 12, perDay: 2 }), listing('2', { price: 30, perDay: 9 }), listing('3', { perDay: null })], topPickId: '1' });
  const f = pageFacts(b);
  assert.equal(f.min, 12);
  assert.equal(f.max, 30);
  assert.equal(f.count, 3);
  assert.deepEqual(f.bestSeller, { title: 'Heated vest 2', perDay: 9 });
  assert.equal(f.top?.id, '1');
  assert.equal(f.cheapest?.id, '1');
  assert.equal(pageFacts(body({ listings: [listing('1'), listing('2', { volume: 5000 })] })).mostOrdered?.id, '2');
});

test('every live page is linked from other pages, however many there are', () => {
  const pages = Array.from({ length: 18 }, (_, i) => ({ slug: `p${i}` }));
  const linked = new Set(pages.flatMap((p) => nextPages(pages, p.slug).map((o) => o.slug)));
  assert.equal(linked.size, 18);
  for (const p of pages) assert.ok(!nextPages(pages, p.slug).includes(p));
  assert.deepEqual(nextPages(pages.slice(0, 3), 'p1').map((p) => p.slug), ['p2', 'p0']);
  assert.equal(nextPages(pages, 'held-page').length, 8, 'a page that is not live yet still links to eight');
});

test('the top pick skips listings with few written reviews, many low ratings or a price far above the rest', () => {
  const found = [
    { id: 'cheap-few', price: 10, reviews: reviews(5, 30, 5) },
    { id: 'low', price: 10, reviews: reviews(4.9, 200, 40, 40) },
    { id: 'pricey', price: 100, reviews: reviews(5, 500) },
    { id: 'ok', price: 12, reviews: reviews(4.6, 300) },
    { id: 'best', price: 14, reviews: reviews(4.8, 300) },
    { id: 'none', price: 11, reviews: null },
  ];
  assert.equal(pickTop(found)?.id, 'best');
  assert.equal(pickSet(found)?.id, 'best', 'the popcorn pens page uses the same rule');
  assert.equal(pickTop([]), null);
});

test('trend regions are the ones the radar scans, and each has full copy in its language', () => {
  assert.ok(isTrendRegion('us') && isTrendRegion('il') && isTrendRegion('eu') && !isTrendRegion('ru'));
  for (const r of TREND_REGIONS) {
    const lang = getRegion(r).lang;
    assert.ok(TREND_LANGS.includes(lang), `${r} (${lang}) has trend page copy`);
    const c = trendCopy(lang);
    for (const [k, v] of Object.entries(c)) {
      if (typeof v === 'string') assert.ok(v.trim().length > 0, `${lang}.${k}`);
    }
    if (lang === 'he') {
      const text = JSON.stringify(c);
      assert.ok(!/[A-Za-z]{3,}/.test(c.h1('אפוד מחומם') + c.h1Pick('אפוד מחומם') + c.pickWhy + c.whyFair + c.whyWait + c.facts(97, '5', '3') + c.notTested + c.checkout + c.buy.replace('AliExpress', '')), 'Hebrew copy has no English words');
      assert.ok(text.length > 0);
    }
  }
});

test('the copy never promises more than the data shows', () => {
  for (const lang of TREND_LANGS) {
    const text = JSON.stringify(trendCopy(lang)) + trendCopy(lang).h1('x') + trendCopy(lang).title('x', 'GBP') + trendCopy(lang).description('x', 5, 'GBP');
    assert.ok(!/guarantee|unbeatable|best price|lowest price|free shipping/i.test(text), lang);
  }
});

test('the hot sweep rotates through the busiest featured categories', () => {
  assert.ok(FEATURED_POOLS.includes('Hot Product') && FEATURED_POOLS.includes('weeklydeals'));
  const p = (second: string, first = '1') => ({ categoryIds: [first, second] });
  const products = [p('10'), p('10'), p('10'), p('20'), p('20'), p('30'), p('40'), p('50'), p('', '60'), p('x')];
  assert.deepEqual(sweepCategories(products, 0, 3), ['10', '20', '30']);
  assert.deepEqual(sweepCategories(products, 1, 3), ['20', '30', '40']);
  assert.deepEqual(sweepCategories(products, 5, 3), ['60', '10', '20'], 'wraps, and falls back to the first level');
  assert.deepEqual(sweepCategories([p('10'), p('20')], 7, 4), ['10', '20']);
  assert.deepEqual(sweepCategories([], 3), []);
});

test('the YouTube source stays off without its key and flag', () => {
  const before = { flag: process.env.TREND_YOUTUBE, key: process.env.YOUTUBE_API_KEY };
  delete process.env.YOUTUBE_API_KEY;
  process.env.TREND_YOUTUBE = '1';
  assert.equal(youtubeEnabled(), false);
  process.env.YOUTUBE_API_KEY = 'k';
  delete process.env.TREND_YOUTUBE;
  assert.equal(youtubeEnabled(), false);
  process.env.TREND_YOUTUBE = '1';
  assert.equal(youtubeEnabled(), true);
  if (before.flag === undefined) delete process.env.TREND_YOUTUBE; else process.env.TREND_YOUTUBE = before.flag;
  if (before.key === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = before.key;
  const phrases = videoPhrases(
    [
      { id: 'a', title: 'I tried the viral heated vest for a week' },
      { id: 'b', title: 'Heated vest review: worth it?' },
      { id: 'c', title: 'Taylor Swift live' },
    ],
    new Set()
  );
  assert.ok(phrases.includes('heated vest'), phrases.join(','));
});

const runRegion = async (page: Record<string, unknown>, keywords: string[] | Error) => {
  const saved: Array<{ status: string; problems: string[] }> = [];
  let calls = 0;
  const sql = async (parts: TemplateStringsArray, ...v: any[]) => {
    const q = parts.join('?');
    if (q.includes('SELECT * FROM trend_pages')) return [{ slug: 'heated-socks', region: 'us', topic: 'heated socks', body: body(), problems: [], live_on: null, ...page }];
    if (q.includes('SELECT keyword FROM trend_keywords') && q.includes('LIMIT')) {
      if (keywords instanceof Error) throw keywords;
      return keywords.map((keyword) => ({ keyword }));
    }
    if (q.includes('INSERT INTO trend_pages')) saved.push({ status: v[3], problems: JSON.parse(v[5]) });
    return [];
  };
  const real = globalThis.fetch;
  globalThis.fetch = (async () => { calls++; return new Response('{}'); }) as any;
  try {
    await runTrendPages(sql, 'us', { deadline: Date.now() + 20_000 });
  } finally {
    globalThis.fetch = real;
  }
  return { saved, calls };
};
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

test('a held page whose topic left the keyword list stays held without being re-read, then expires', async () => {
  const held = { status: 'held', created_on: daysAgo(5), refreshed_on: daysAgo(1) };
  const r = await runRegion(held, ['heated gloves']);
  assert.equal(r.calls, 0);
  assert.equal(r.saved.length, 1);
  assert.equal(r.saved[0].status, 'held');
  assert.match(r.saved[0].problems[0], /^keyword: the topic is no longer/);
  assert.equal((await runRegion({ ...held, created_on: daysAgo(31) }, [])).saved[0].status, 'retired');
});

test('a held page stays held, untouched, when the keyword list cannot be read', async () => {
  const r = await runRegion({ status: 'held', created_on: daysAgo(5), refreshed_on: daysAgo(1) }, new Error('db down'));
  assert.deepEqual(r, { saved: [], calls: 0 });
});

test('a held page on the list is re-read, by seed or by keyword', async () => {
  const held = { status: 'held', created_on: daysAgo(5), refreshed_on: daysAgo(1) };
  assert.ok((await runRegion(held, ['heated socks'])).calls > 0);
  assert.ok((await runRegion({ ...held, slug: 'hair-trimmer', topic: 'hair trimmer' }, [])).calls > 0);
});

test('a live page is judged on its gates, not on the keyword list', async () => {
  const live = { status: 'live', created_on: daysAgo(40), live_on: daysAgo(20) };
  assert.deepEqual(await runRegion({ ...live, refreshed_on: daysAgo(1) }, []), { saved: [], calls: 0 });
  assert.deepEqual(topicProblems('live', 'beanie', new Set()), []);
  assert.deepEqual(topicProblems('live', 'beanie', null), []);
  const fragment = await runRegion({ ...live, slug: 'electric-hair', topic: 'electric hair', refreshed_on: daysAgo(1) }, ['electric hair']);
  assert.deepEqual([fragment.calls, fragment.saved.map((p) => p.status)], [0, ['retired']]);
  assert.ok((await runRegion({ ...live, refreshed_on: daysAgo(8) }, [])).calls > 0);
});

test('a live page chosen by older listing rules is read again at once', async () => {
  const live = { status: 'live', created_on: daysAgo(40), live_on: daysAgo(20), refreshed_on: daysAgo(1) };
  assert.ok((await runRegion({ ...live, body: body({ match: undefined }) }, [])).calls > 0);
});

test('a live page shows the right listings it found, however few, and keeps its old ones when it found none', () => {
  const old = body({ match: undefined });
  const one = body({ listings: [listing('7')], topPickId: '7' });
  assert.deepEqual(keptBody(old, one), { body: one, problems: [] });
  const none = keptBody(old, body({ listings: [], topPickId: null }));
  assert.deepEqual(none.body, { ...old, match: MATCH_VERSION });
  assert.match(none.problems[0], /^match:/);
});

test('a page that came down with no listings at all is checked again for 30 days, any other stays down', async () => {
  const down = { status: 'retired', live_on: daysAgo(12), created_on: daysAgo(13), refreshed_on: daysAgo(1) };
  const none = ['listings: 0 of 3', 'top-pick: no well rated listing with enough orders'];
  assert.ok((await runRegion({ ...down, slug: 'hair-trimmer', topic: 'hair trimmer', problems: none }, [])).calls > 0);
  assert.equal(mayReturn({ status: 'retired', liveOn: daysAgo(12), createdOn: daysAgo(31), refreshedOn: daysAgo(1), problems: none }, daysAgo(0)), false);
  assert.equal(mayReturn({ status: 'retired', liveOn: null, createdOn: daysAgo(13), refreshedOn: daysAgo(1), problems: none }, daysAgo(0)), false);
  assert.equal(mayReturn({ status: 'retired', liveOn: daysAgo(12), createdOn: daysAgo(13), refreshedOn: daysAgo(1), problems: ['listings: 2 of 3'] }, daysAgo(0)), false);
});

test('the sitemap lists live pages only, and the hub once it has three', () => {
  const page = (slug: string, region = 'us') => ({ slug, region, topic: slug, status: 'live' as const, body: body(), problems: [], createdOn: '2026-12-01', liveOn: '2026-12-08', refreshedOn: '2026-12-08' });
  const two = trendSitemapUrls('us', [page('a'), page('b'), page('c', 'uk')]);
  assert.deepEqual(two.map((u) => u.loc.replace(/^https?:\/\/[^/]+/, '')), ['/us/trend/a', '/us/trend/b']);
  const three = trendSitemapUrls('us', [page('a'), page('b'), page('c')]);
  assert.equal(three[0].loc.replace(/^https?:\/\/[^/]+/, ''), '/us/trend');
  assert.deepEqual(trendSitemapUrls('ru', [page('a', 'ru')]), []);
});

test('a TikTok topic whose listings already sell skips the week of readings; others do not', () => {
  const fresh = [1, 2, 3].map((i) => listing(String(i), { perDay: null, trackedDays: 0, volume: 400 }));
  const tracked = (b: TrendPageBody) => gateProblems(b, 'en').some((p) => p.startsWith('tracked'));
  assert.equal(tracked(body({ source: 'tiktok', listings: fresh })), false);
  assert.equal(tracked(body({ source: 'radar', listings: fresh })), true);
  assert.equal(tracked(body({ source: 'tiktok', listings: fresh.map((l) => ({ ...l, volume: 100 })) })), true, 'too few lifetime orders');
  const slow = [1, 2, 3].map((i) => listing(String(i), { perDay: 1, volume: 900 }));
  assert.ok(gateProblems(body({ source: 'tiktok', listings: slow }), 'en').some((p) => p.startsWith('selling')), 'once measured, the selling gate applies');
});

test('a fast-lane page prints no sales rate before a few days of readings', () => {
  const b = body({ source: 'tiktok', listings: [1, 2, 3].map((i) => listing(String(i), { perDay: 40, trackedDays: 1, volume: 500 })) });
  assert.equal(pageFacts(b).bestSeller, null);
  assert.equal(rateShown(b.listings[0]), false);
  assert.equal(rateShown(listing('1', { perDay: 4, trackedDays: 3 })), true);
  assert.equal(rateShown(listing('1', { perDay: 0, trackedDays: 9 })), false);
});

test('TikTok topics come before every other candidate', () => {
  const out = orderCandidates({ tiktok: ['ice roller'], landed: ['heated vest'], radar: [], taken: new Set(), covered: () => false });
  assert.deepEqual(out.map((c) => [c.topic, c.source]), [['ice roller', 'tiktok'], ['heated vest', 'assistant-landing']]);
});

test('a page whose prices cannot be judged yet has a title and description that promise no judgement', () => {
  for (const lang of TREND_LANGS) {
    const t = trendCopy(lang);
    assert.notEqual(t.titleNew('X', 'USD'), t.title('X', 'USD'), lang);
    assert.notEqual(t.descriptionNew('X', 3, 'USD'), t.description('X', 3, 'USD'), lang);
    assert.notEqual(t.h1Pick('X'), t.h1('X'), lang);
    assert.doesNotMatch(t.titleNew('X', 'USD') + t.h1Pick('X'), /today|היום|heute|aujourd|hoy|oggi/i, lang);
  }
});
