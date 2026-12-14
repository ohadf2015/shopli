import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cdnWasPurged, prewarmPaths, warmPaths } from '../lib/prewarm';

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
