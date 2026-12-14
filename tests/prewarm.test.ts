import { test } from 'node:test';
import assert from 'node:assert/strict';
import { staleSeconds } from '../lib/api-cache';
import { readFileSync } from 'node:fs';
import { answerWarmPaths, cdnWasPurged, prewarmPaths, warmPaths } from '../lib/prewarm';

test('every slow price page type is on the warm list, IL in full', () => {
  const paths = prewarmPaths();
  for (const re of [/^\/il\/mood\//, /^\/il\/compare\//, /^\/il\/collection\//, /^\/il\/trending$/, /^\/eu\/winter$/, /^\/il$/, /^\/eu$/, /^\/deals$/]) {
    assert.ok(paths.some((p) => re.test(p)), String(re));
  }
  assert.equal(new Set(paths).size, paths.length);
});

test('editorial collections are warmed in every region, after the IL pages', () => {
  const paths = prewarmPaths();
  const lastIl = Math.max(...paths.map((p, i) => (p.startsWith('/il/') ? i : -1)));
  for (const code of ['eu', 'de', 'fr', 'es', 'it', 'ru']) {
    const i = paths.indexOf(`/${code}/collection/home-gym`);
    assert.ok(i > lastIl, `${code} home-gym is warmed after every IL page`);
  }
});

test('warming stops starting pages at the deadline and counts failures', async () => {
  const seen: string[] = [];
  const fake = (async (url: string) => {
    seen.push(url);
    return { ok: !url.endsWith('bad'), arrayBuffer: async () => new ArrayBuffer(0) };
  }) as unknown as typeof fetch;
  const r = await warmPaths('https://x', ['/a', '/bad', '/c'], Date.now() + 10_000, 2, fake);
  assert.deepEqual({ warmed: r.warmed, failed: r.failed, skipped: r.skipped }, { warmed: 2, failed: 1, skipped: 0 });
  const late = await warmPaths('https://x', ['/a', '/b'], Date.now() - 1, 2, fake);
  assert.equal(late.skipped, 2);
});

test('a deploy-emptied CDN is detected from the first warm page', async () => {
  const reply = (cache: string | null) => (async () => ({ headers: new Headers(cache ? { 'x-vercel-cache': cache } : {}), arrayBuffer: async () => new ArrayBuffer(0) })) as unknown as typeof fetch;
  assert.equal(await cdnWasPurged('https://x', reply('HIT')), false);
  assert.equal(await cdnWasPurged('https://x', reply('STALE')), false);
  assert.equal(await cdnWasPurged('https://x', reply('MISS')), true);
  assert.equal(await cdnWasPurged('https://x', (async () => { throw new Error('down'); }) as unknown as typeof fetch), true);
});

test('US and UK answers are warmed only once the stored ones have died, on a URL the CDN has never seen', () => {
  const tick = 15 * 60_000;
  const day = Date.UTC(2026, 11, 15);
  const runs = Array.from({ length: 96 }, (_, i) => day + i * tick).filter((t) => answerWarmPaths(t).length);
  assert.ok(runs.length === 19 || runs.length === 20);
  const lifeMs = (600 + staleSeconds('aliexpress.affiliate.productdetail.get')) * 1000;
  runs.slice(1).forEach((t, i) => assert.ok(t - runs[i] > lifeMs && t - runs[i] <= lifeMs + tick));
  const urls = runs.flatMap((t) => answerWarmPaths(t));
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(answerWarmPaths(runs[0]).map((u) => u.split('?')[0]), ['/us', '/uk', '/us/trending', '/uk/trending']);
  assert.match(readFileSync('pages/api/cron/prewarm.ts', 'utf8'), /\[\.\.\.pages, \.\.\.answerWarmPaths\(started\)\]/);
});
