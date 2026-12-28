import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

/** Runs a route with a stand-in database and network, and returns what it noted about the run. */
async function noted(route: string, req: any, reply: (url: string) => Response) {
  const calls: Array<{ text: string; values: any[] }> = [];
  const neonPath = require.resolve('@neondatabase/serverless');
  const realNeon = require.cache[neonPath];
  const realFetch = global.fetch;
  const env = { ...process.env };
  const sql = async (t: TemplateStringsArray, ...values: any[]) => {
    const text = t.join('?');
    calls.push({ text, values });
    return /INSERT INTO cron_leases/.test(text) ? [{ holder: 'x' }] : [];
  };
  require.cache[neonPath] = { id: neonPath, filename: neonPath, loaded: true, exports: { neon: () => sql } } as any;
  Object.assign(process.env, { CRON_SECRET: 's', DATABASE_URL: 'postgres://x', ADMIN_TOKEN: 'a', AI_GATEWAY_API_KEY: 'k' });
  global.fetch = (async (u: any) => reply(String(u))) as typeof fetch;
  let status = 0;
  let body: any;
  const res = { setHeader() {}, status(c: number) { status = c; return this; }, json(b: unknown) { body = b; return this; } };
  try {
    const handler = require(path.join(process.cwd(), `.test-build/pages/api/${route}.js`)).default;
    await handler({ query: {}, method: 'GET', headers: { authorization: 'Bearer s', 'x-admin-token': 'a' }, ...req }, res);
  } finally {
    global.fetch = realFetch;
    process.env = env;
    if (realNeon) require.cache[neonPath] = realNeon; else delete require.cache[neonPath];
  }
  const run = calls.find((c) => /INSERT INTO trend_source_runs/.test(c.text));
  return { status, body, run: run && { source: run.values[0], ok: run.values[1], read: run.values[2], found: run.values[3], note: run.values[4] } };
}

const rss = (...terms: string[]) => `<rss>${terms.map((t) => `<item><title>${t}</title><ht:approx_traffic>2000+</ht:approx_traffic></item>`).join('')}</rss>`;

test('Google: a feed full of sport and news is a good run that found nothing', async () => {
  const { status, run } = await noted('cron/google-trends', {}, () => new Response(rss('nuggets vs pacers', 'tom felton')));
  assert.equal(status, 200);
  assert.deepEqual(run, { source: 'google-trends', ok: true, read: 14, found: 0, note: null });
});

test('Google: every country refused is a failed run with the reason', async () => {
  const { run } = await noted('cron/google-trends', {}, () => new Response('', { status: 429 }));
  assert.equal(run!.ok, false);
  assert.match(run!.note, /^US: rss 429, GB: rss 429/);
});

test('Google: a try with one country or without saving is not noted', async () => {
  assert.equal((await noted('cron/google-trends', { query: { geo: 'US' } }, () => new Response(rss('x y')))).run, undefined);
  assert.equal((await noted('cron/google-trends', { query: { dry: '1' } }, () => new Response(rss('x y')))).run, undefined);
});

test('TikTok: the Mac can say why it has no videos', async () => {
  const { status, run } = await noted('admin/tiktok-signals', { method: 'POST', body: { failed: 'TikTok search showed no videos' } }, () => new Response('{}'));
  assert.equal(status, 200);
  assert.deepEqual(run, { source: 'tiktok', ok: false, read: 0, found: 0, note: 'TikTok search showed no videos' });
});

test('TikTok: videos that are all old are a good run, an empty delivery is not', async () => {
  const old = await noted('admin/tiktok-signals', { method: 'POST', body: { videos: [], read: 80 } }, () => new Response('{}'));
  assert.deepEqual(old.run, { source: 'tiktok', ok: true, read: 80, found: 0, note: null });
  const empty = await noted('admin/tiktok-signals', { method: 'POST', body: { videos: [] } }, () => new Response('{}'));
  assert.equal(empty.run!.ok, false);
});
