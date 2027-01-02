import './ali-env';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rememberedLinks, rememberLinks } from '../lib/buy-links';
import { generatePromotionLinks } from '../lib/aliexpress';
import { publicListings } from '../lib/blog-page';
import { asSweep } from '../lib/ali-limiter';
import { getTrendPage } from '../lib/trend-page-store';
import { runTrendPages } from '../lib/trend-page-run';

const ID = '1005007001234567';
const LINK = `https://s.click.aliexpress.com/s/${ID}`;

/** Stands in for the api_cache table: takes the batched insert, answers the lookup. */
function table() {
  const rows = new Map<string, string>();
  const sql = async (s: TemplateStringsArray, ...v: any[]) => {
    const q = s.join('?');
    if (q.includes('INSERT INTO api_cache')) {
      const [, keys, links] = v;
      keys.forEach((k: string, i: number) => rows.set(k, links[i]));
      return [];
    }
    return v[0].filter((k: string) => rows.has(k)).map((key: string) => ({ key, link: rows.get(key) }));
  };
  return { rows, sql };
}

test('a link AliExpress issued once is found again without asking it', async () => {
  const { rows, sql } = table();
  rememberLinks([[ID, LINK]], sql);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(rows.get(`link:${ID}`), LINK);
  assert.deepEqual([...(await rememberedLinks([ID, '1005009'], sql))], [[ID, LINK]]);
});

test('a store that is down costs a click its shortcut, not its page', async () => {
  const down = async () => { throw new Error('down'); };
  rememberLinks([['1005007009999999', LINK]], down);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal((await rememberedLinks(['1005007008888888'], down)).size, 0);
});

test('a click is credited from the remembered link while AliExpress refuses calls', async () => {
  const real = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; return { json: async () => ({ error_response: { code: 'ApiCallLimit', msg: '' } }) }; }) as unknown as typeof fetch;
  try {
    rememberLinks([['1005007002222222', LINK]], table().sql);
    assert.equal((await generatePromotionLinks(['1005007002222222'])).get('1005007002222222'), LINK);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = real;
  }
});

const oldListing = { id: ID, title: 'Heated vest', price: 20, currency: 'EUR', imageUrl: 'x', affiliateLink: LINK, commissionRate: 9, volume: 900, rating: 97, perDay: null, trackedDays: 0, reviews: null };
const row = { slug: 'heated-vest', region: 'de', topic: 'heated vest', status: 'live', problems: [], created_on: '2026-11-01', live_on: '2026-11-08', refreshed_on: '2026-11-08',
  body: { topic: 'heated vest', name: 'Beheizte Weste', region: 'de', listings: [oldListing], topPickId: ID, priceHistory: [], ordersPerDay: [], checkedAt: '2026-11-08', source: 'radar' } };

test('a trend page stored before the change is served without commission or tracked link', async () => {
  const page = await getTrendPage('heated-vest', 'de', async () => [row]);
  assert.doesNotMatch(JSON.stringify(page), /commissionRate|s\.click/);
  assert.equal(page!.body.listings[0].affiliateLink, `/api/go?id=${ID}&region=de`);
});

test('a guide saved before the change is served without commission or tracked link', () => {
  const saved = publicListings({ pickProducts: [oldListing], cheapest: {} } as any, 'de');
  assert.doesNotMatch(JSON.stringify(saved), /commissionRate|s\.click/);
});

test('a live trend page is left alone when AliExpress calls were stopped', async () => {
  const real = globalThis.fetch;
  let answer: unknown = { aliexpress_affiliate_product_query_response: { resp_result: { resp_code: 405 } } };
  globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => answer, text: async () => '' })) as unknown as typeof fetch;
  const saves: unknown[][] = [];
  const sql = async (s: TemplateStringsArray, ...v: unknown[]) => {
    const q = s.join('?');
    if (q.includes('INSERT INTO trend_pages')) saves.push(v);
    if (q.includes('SELECT * FROM trend_pages')) return [structuredClone(row)];
    if (/FROM trend_keywords/.test(q)) return [{ keyword: 'heated vest', term: 'heated vest' }];
    return [];
  };
  const run = (stopped: boolean) => asSweep('test', async (sweep) => {
    if (stopped) sweep.stopped = 'refused';
    return runTrendPages(sql, 'de', { deadline: Date.now() + 60_000 });
  }, async () => undefined);
  try {
    await run(true);
    assert.equal(saves.length, 0);
    await run(false);
    assert.ok(saves.length > 0, 'an ordinary run does re-check the page');
    assert.equal(saves[0][3], 'live', 'AliExpress answered that there are no such listings, and the page stays up');
    assert.match(String(saves[0][5]), /match: no listing/);
    saves.length = 0;
    answer = { error_response: { code: 'ApiCallLimit', msg: 'refused' } };
    await run(false);
    assert.equal(saves.length, 0, 'a refused search says nothing about the page');
  } finally {
    globalThis.fetch = real;
  }
});
