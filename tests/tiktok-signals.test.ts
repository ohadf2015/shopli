import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProductTypes, risingVideos, MIN_VIEWS_PER_DAY } from '../lib/tiktok-signals';
import { alertsFor, digestText } from '../lib/trend-monitor';
import { recordRun } from '../lib/source-runs';

const NOW = 1_800_000_000;
const v = (id: string, views: number, ageDays: number) => ({ url: `https://www.tiktok.com/@a/video/${id}`, caption: `cap ${id}`, views, postedAt: NOW - ageDays * 86400 });

test('rising videos are from the last week, fast enough, deduplicated and fastest first', () => {
  const out = risingVideos([v('1', 70_000, 2), v('2', 500_000, 10), v('3', 1_000, 1), v('4', 300_000, 1), v('4', 300_000, 1), { ...v('5', 90_000, 1), url: 'https://evil.example/video/5' }], NOW);
  assert.deepEqual(out.map((x) => [x.url.split('/').pop(), x.viewsPerDay]), [['4', 300_000], ['1', 35_000]]);
  assert.ok(out.every((x) => x.viewsPerDay >= MIN_VIEWS_PER_DAY));
});

test('product types: two or three plain words per caption, anything else is none', () => {
  assert.deepEqual(parseProductTypes('```json\n["Ice Roller", "", "led strip lights for room", "x", 5]\n```', 5), ['ice roller', '', '', '', '']);
  assert.deepEqual(parseProductTypes('["heated vest","mini projector"]', 3), ['heated vest', 'mini projector', '']);
  assert.deepEqual(parseProductTypes('not json', 2), ['', '']);
});

test('alerts name a silent source, a failing naming model and unpushed live pages', () => {
  const sources = [
    { source: 'tiktok', last: null, lastDay: 0, lastWeek: 0 },
    { source: 'google-trends', last: '2026-12-13', lastDay: 3, lastWeek: 9 },
    { source: 'trend-pages', last: '2026-12-14', lastDay: 9, lastWeek: 50 },
    { source: 'keywords:assistant-landing', last: '2026-12-13', lastDay: 5, lastWeek: 5 },
  ];
  const live = [{ region: 'us', slug: 'a', topic: 'a', source: 'tiktok', liveOn: '2026-12-14', pushedOn: null, daysToLive: 0 }];
  const a = alertsFor({ sources, held: { count: 10, problems: [{ problem: 'name: no product-type name', pages: 7 }] }, live }, '2026-12-14');
  assert.equal(a.length, 3);
  assert.match(a[0], /^tiktok: nothing recorded ever \(it runs on the Mac/);
  assert.match(a[1], /naming model/);
  assert.match(a[2], /us\/a/);
  const quiet = alertsFor({ sources, held: { count: 0, problems: [] }, live: [{ ...live[0], pushedOn: '2026-12-14' }] }, '2026-12-14');
  assert.equal(quiet.length, 1);
  assert.match(quiet[0], /^tiktok: nothing recorded ever/);
});

const feed = (source: string, last: string | null, run?: object) => ({ source, last, lastDay: 0, lastWeek: 0, run: run && { source, read: 0, found: 0, note: null, ...run } }) as any;
const onTime = [feed('trend-pages', '2026-12-28'), feed('keywords:assistant-landing', '2026-12-28')];
const alerts = (...sources: any[]) => alertsFor({ sources: [...onTime, ...sources], held: { count: 0, problems: [] }, live: [] }, '2026-12-28');
const tiktokFine = feed('tiktok', '2026-12-25', { ranAt: '2026-12-27T17:35:00Z', okAt: '2026-12-27T17:35:00Z', read: 90 });

test('a feed that ran well and found nothing new is not called broken', () => {
  const google = feed('google-trends', '2026-12-14', { ranAt: '2026-12-28T05:00:00Z', okAt: '2026-12-28T05:00:00Z', read: 70 });
  assert.deepEqual(alerts(tiktokFine, google), []);
});

test('a feed whose runs fail is named with the reason, one that stopped running with its last day', () => {
  const failing = feed('google-trends', '2026-12-14', { ranAt: '2026-12-28T05:00:00Z', okAt: '2026-12-25T21:00:00Z', note: 'US: rss 429' });
  assert.deepEqual(alerts(tiktokFine, failing), ['google-trends: no good run since 2026-12-25, the last one failed: US: rss 429']);
  const google = feed('google-trends', null, { ranAt: '2026-12-28T05:00:00Z', okAt: '2026-12-28T05:00:00Z' });
  const off = feed('tiktok', '2026-12-25', { ranAt: '2026-12-25T17:35:00Z', okAt: '2026-12-25T17:35:00Z' });
  assert.match(alerts(off, google)[0], /^tiktok: no good run since 2026-12-25, and it has not run since 2026-12-25 \(it runs on the Mac/);
});

test('one failed evening is no alarm while the last good run is recent', () => {
  const google = feed('google-trends', null, { ranAt: '2026-12-28T05:00:00Z', okAt: '2026-12-28T05:00:00Z' });
  assert.deepEqual(alerts(feed('tiktok', null, { ranAt: '2026-12-27T17:35:00Z', okAt: '2026-12-26T17:35:00Z', note: 'TikTok search showed no videos' }), google), []);
});

test('the email says when each feed ran, what it read and what it found', () => {
  const m = { at: '2026-12-28T08:00:00Z', sources: [tiktokFine], newKeywords: [], rising: [], live: [], held: { count: 0, problems: [] }, alerts: [] };
  assert.match(digestText(m), /Every source ran on time\./);
  assert.match(digestText(m), /- tiktok: ran 2026-12-27, read 90, found 0; last find 2026-12-25/);
});

test('a run is noted with a short reason, keeps the last good time, and a database error does not stop the feed', async () => {
  const seen: Array<{ text: string; values: unknown[] }> = [];
  const sql = async (t: TemplateStringsArray, ...values: unknown[]) => { seen.push({ text: t.join('?'), values }); return []; };
  await recordRun(sql, 'tiktok', { ok: false, read: 0, found: 0, note: `a\n ${'x'.repeat(400)}` });
  const insert = seen.find((q) => q.text.includes('INSERT'))!;
  assert.match(insert.text, /COALESCE\(EXCLUDED\.ok_at, trend_source_runs\.ok_at\)/);
  assert.equal(insert.values[0], 'tiktok');
  assert.ok(insert.values.some((v) => typeof v === 'string' && v.startsWith('a x') && v.length === 200));
  await recordRun(async () => { throw new Error('down'); }, 'tiktok', { ok: true, read: 1, found: 0 });
});

test('each video goes to the model as its caption, then its cover picture when there is one', () => {
  const { productTypeContent } = require('../lib/tiktok-signals');
  const parts = productTypeContent([{ caption: 'Die gehört\nin jede Küche ✂️' , cover: 'QUJD' }, { caption: 'no cover' }]);
  assert.deepEqual(parts.slice(1).map((p: any) => p.type === 'text' ? p.text : p.image_url.url), ['Video 1: Die gehört in jede Küche ✂️', 'data:image/jpeg;base64,QUJD', 'Video 2: no cover']);
  const out = risingVideos([{ ...v('9', 90_000, 1), cover: 'not base64!' }], NOW);
  assert.equal(out[0].cover, undefined);
});
