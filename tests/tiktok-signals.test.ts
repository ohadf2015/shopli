import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProductTypes, risingVideos, MIN_VIEWS_PER_DAY } from '../lib/tiktok-signals';
import { alertsFor } from '../lib/trend-monitor';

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
  assert.match(a[0], /^tiktok: nothing recorded ever/);
  assert.match(a[1], /naming model/);
  assert.match(a[2], /us\/a/);
  const quiet = alertsFor({ sources, held: { count: 0, problems: [] }, live: [{ ...live[0], pushedOn: '2026-12-14' }] }, '2026-12-14');
  assert.deepEqual(quiet, ['tiktok: nothing recorded ever']);
});

test('each video goes to the model as its caption, then its cover picture when there is one', () => {
  const { productTypeContent } = require('../lib/tiktok-signals');
  const parts = productTypeContent([{ caption: 'Die gehört\nin jede Küche ✂️' , cover: 'QUJD' }, { caption: 'no cover' }]);
  assert.deepEqual(parts.slice(1).map((p: any) => p.type === 'text' ? p.text : p.image_url.url), ['Video 1: Die gehört in jede Küche ✂️', 'data:image/jpeg;base64,QUJD', 'Video 2: no cover']);
  const out = risingVideos([{ ...v('9', 90_000, 1), cover: 'not base64!' }], NOW);
  assert.equal(out[0].cover, undefined);
});
