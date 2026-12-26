import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBlueskyPost, graphemes } from '../lib/bluesky';
import type { Pick, PickReason } from '../lib/picks';

function pick(over: Partial<Pick> = {}): Pick {
  return {
    productId: '3256806982218974', title: '20Pcs Silicone Winder Organizer Cable Clip for Car USB', price: 2.17, currency: 'USD',
    imageUrl: 'https://ae-pic-a1.aliexpress-media.com/kf/S1.jpg', rating: 98, volume: 5870, category: 'Desk Setup', reason: 'surging' as PickReason, score: 78,
    perDay: 8, recentPerDay: 1216, surge: 27, spanDays: 14, priceNow: 2.17, priceMedian: 2.5, dropPct: 13, asOf: '2026-12-25', ...over,
  };
}

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const timeout = () => Object.assign(new Error('timed out'), { name: 'TimeoutError' });
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

type Fake = Partial<Record<'session' | 'photo' | 'upload' | 'post' | 'telegram', (n: number, url: string) => Response>>;

/** Runs a job against stand-ins for the service, with the status codes and bodies the real endpoints give. */
async function run(job: 'bluesky-daily' | 'telegram-daily', fake: Fake = {}, { env = {}, query = {}, picks: list }: { env?: Record<string, string>; query?: Record<string, string>; picks?: Pick[] } = {}) {
  const picks = require('../lib/picks');
  const log = require('../lib/telegram-log');
  const saved = { fetch: globalThis.fetch, env: process.env, read: picks.readPickCandidates, mark: log.markSent, sent: log.sentLately, error: console.error };
  const marked: string[] = [];
  const records: any[] = [];
  const uploads: any[] = [];
  const calls: string[] = [];
  process.env = { ...saved.env, CRON_SECRET: 's', TELEGRAM_BOT_TOKEN: 't', BLUESKY_HANDLE: 'tryshopli.bsky.social', BLUESKY_APP_PASSWORD: 'pw', ...env };
  delete process.env.DATABASE_URL;
  delete process.env.NEON_DATABASE_URL;
  const names = ['Silicone cable organizer clips', 'Wireless bluetooth earbuds', 'Plush squeaky dog toy', 'Heated ski gloves'];
  const all = list ?? names.map((title, i) => pick({ productId: String(i + 1), title, category: `Group ${title.split(' ')[0]}`, score: 90 - i }));
  picks.readPickCandidates = async () => all;
  log.markSent = async (channel: string, item: string) => { marked.push(`${channel} ${item}`); };
  log.sentLately = async (channel: string) => new Set(channel === 'bsky:tryshopli' ? ['1'] : []);
  console.error = () => undefined;
  globalThis.fetch = (async (input: string, init: any = {}) => {
    const url = String(input);
    calls.push(url);
    if (!url.includes('api.telegram.org')) assert.ok(init.signal, `${url} has a time limit`);
    if (url.endsWith('com.atproto.server.createSession')) {
      assert.deepEqual(JSON.parse(init.body), { identifier: 'tryshopli.bsky.social', password: 'pw' });
      return fake.session?.(0, url) ?? reply(200, { did: 'did:plc:abc', handle: 'tryshopli.bsky.social', accessJwt: 'jwt', refreshJwt: 'r', active: true });
    }
    if (url.includes('aliexpress-media.com')) return fake.photo?.(0, url) ?? new Response(JPEG, { status: 200 });
    if (url.endsWith('com.atproto.repo.uploadBlob')) {
      uploads.push({ headers: init.headers, size: init.body.byteLength });
      return fake.upload?.(uploads.length, url) ?? reply(200, { blob: { $type: 'blob', ref: { $link: 'bafkrei' }, mimeType: init.headers['Content-Type'], size: init.body.byteLength } });
    }
    if (url.endsWith('com.atproto.repo.createRecord')) {
      assert.equal(init.headers.Authorization, 'Bearer jwt');
      records.push(JSON.parse(init.body));
      return fake.post?.(records.length, url) ?? reply(200, { uri: 'at://did:plc:abc/app.bsky.feed.post/3k', cid: 'bafy', validationStatus: 'valid' });
    }
    if (url.includes('api.telegram.org')) return reply(200, { ok: true, result: { title: 'x', description: 'y' } });
    throw new Error('offline');
  }) as any;
  const out: { status: number; body: any } = { status: 0, body: null };
  const res: any = { setHeader() {}, status: (s: number) => { out.status = s; return res; }, json: (b: unknown) => { out.body = b; return res; } };
  try {
    await require(`../pages/api/cron/${job}`).default({ headers: { authorization: 'Bearer s' }, query }, res);
  } finally {
    globalThis.fetch = saved.fetch;
    process.env = saved.env;
    picks.readPickCandidates = saved.read;
    log.markSent = saved.mark;
    log.sentLately = saved.sent;
    console.error = saved.error;
  }
  return { ...out, marked, records, uploads, calls };
}

test('a post says why the product is here, its price, the measured fact and the commission', () => {
  assert.equal(buildBlueskyPost('us', pick(), '$').text, [
    'This one is selling fast.',
    'Silicone Winder Organizer Cable Clip\nIt costs $2.17 on AliExpress. About 1,216 are sold a day, up from 8 on a usual day.',
    'Shopli earns a commission when you buy through these links.',
    '#AliExpress #DeskSetup',
  ].join('\n\n'));
  assert.match(buildBlueskyPost('us', pick({ reason: 'price_drop' }), '$').text, /That is 13% below the usual price of \$2\.50 over the last 14 days\./);
  assert.match(buildBlueskyPost('us', pick({ reason: 'bestseller', perDay: 32 }), '$').text, /About 32 are sold a day\./);
});

test('tags point at their UTF-8 bytes when the title is not plain ASCII', () => {
  const post = buildBlueskyPost('us', pick({ title: 'Décor café lámpara 360° 灯 🎄 lamp', category: 'Décor & Café' }), '€');
  const bytes = Buffer.from(post.text);
  assert.ok(bytes.length > post.text.length);
  assert.deepEqual(post.facets.map((f) => bytes.subarray(f.index.byteStart, f.index.byteEnd).toString()), ['#AliExpress', '#DécorCafé']);
  assert.deepEqual(post.facets.map((f) => f.features[0].tag), ['AliExpress', 'DécorCafé']);
});

test('no post is over 300 characters as Bluesky counts them, and the commission line always stays', () => {
  for (const title of ['word '.repeat(80), 'x'.repeat(400), '👩‍👩‍👧‍👦'.repeat(60), 'é '.repeat(200)]) {
    for (const reason of ['surging', 'price_drop', 'bestseller'] as const) {
      const { text } = buildBlueskyPost('us', pick({ title, reason, price: 12345.67, priceMedian: 23456.78, recentPerDay: 1234567, perDay: 123456, category: 'Phones Telecom Access' }), '$');
      assert.ok(graphemes(text) <= 300, `${graphemes(text)}`);
      assert.match(text, /Shopli earns a commission/);
    }
  }
});

test('three unsent products go out as link cards with their photo', async () => {
  const { status, body, records, uploads, marked } = await run('bluesky-daily');
  assert.equal(status, 200);
  assert.equal(body.result, 'sent 3/3');
  assert.deepEqual(marked, ['bsky:tryshopli 2', 'bsky:tryshopli 3', 'bsky:tryshopli 4']);
  assert.equal(uploads[0].headers['Content-Type'], 'image/jpeg');
  const { repo, collection, record } = records[0];
  assert.deepEqual([repo, collection, record.$type, record.langs], ['did:plc:abc', 'app.bsky.feed.post', 'app.bsky.feed.post', ['en']]);
  assert.ok(!Number.isNaN(Date.parse(record.createdAt)));
  assert.equal(record.embed.$type, 'app.bsky.embed.external');
  assert.equal(record.embed.external.uri, 'https://www.tryshopli.com/us/product/2?utm_source=bluesky&utm_medium=social');
  assert.equal(record.embed.external.thumb.ref.$link, 'bafkrei');
});

test('a photo that is too big is asked for smaller, a WebP keeps its true type, and a failed upload still leaves a card', async () => {
  const big = new Uint8Array(1_000_001);
  big.set(JPEG);
  const smaller = await run('bluesky-daily', { photo: (_, url) => new Response(url.includes('_960x960') ? big : JPEG) }, { query: { count: '1' } });
  assert.equal(smaller.uploads[0].size, JPEG.length);
  const webp = await run('bluesky-daily', { photo: () => new Response('RIFF0000WEBPVP8 ', { headers: { 'Content-Type': 'image/jpeg' } }) }, { query: { count: '1' } });
  assert.equal(webp.uploads[0].headers['Content-Type'], 'image/webp');
  const none = await run('bluesky-daily', { upload: () => reply(413, { error: 'PayloadTooLarge', message: 'request entity too large' }) }, { query: { count: '1' } });
  assert.equal(none.status, 200);
  assert.ok(!('thumb' in none.records[0].record.embed.external));
});

test('without the account settings Bluesky is skipped and says so, and Telegram still posts', async () => {
  for (const env of [{ BLUESKY_HANDLE: '' }, { BLUESKY_APP_PASSWORD: '' }]) {
    const { status, body, calls } = await run('bluesky-daily', {}, { env });
    assert.equal(status, 200);
    assert.match(body.result, /^skipped: BLUESKY_HANDLE or BLUESKY_APP_PASSWORD not set/);
    assert.deepEqual(calls, []);
    const telegram = await run('telegram-daily', {}, { env, query: { region: 'es', count: '1' } });
    assert.equal(telegram.status, 200);
    assert.match(telegram.body.results.es, /^sent 1\/1/);
  }
});

test('one refused post does not stop the next, and stays unsent', async () => {
  const { status, body, marked } = await run('bluesky-daily', { post: (n) => (n === 1 ? reply(400, { error: 'InvalidRequest', message: 'Invalid record' }) : undefined as any) });
  assert.equal(status, 200);
  assert.equal(body.result, 'sent 2/3');
  assert.match(body.errors[0], /createRecord 400: Invalid record/);
  assert.deepEqual(marked, ['bsky:tryshopli 3', 'bsky:tryshopli 4']);
});

test('a post that timed out is remembered as sent and not tried again', async () => {
  const { status, records, marked } = await run('bluesky-daily', { post: () => { throw timeout(); } }, { query: { count: '1' } });
  assert.equal(records.length, 1);
  assert.deepEqual(marked, ['bsky:tryshopli 2']);
  assert.equal(status, 500);
});

test('a run where nothing goes out answers 500', async () => {
  const refused = await run('bluesky-daily', { post: () => reply(502, { error: 'UpstreamFailure' }) });
  assert.deepEqual([refused.status, refused.records.length, refused.marked], [500, 3, []]);
  const signedOut = await run('bluesky-daily', { session: () => reply(401, { error: 'AuthenticationRequired', message: 'Invalid identifier or password' }) });
  assert.equal(signedOut.status, 500);
  assert.match(signedOut.body.result, /createSession 401: Invalid identifier or password/);
  assert.doesNotMatch(JSON.stringify(signedOut.body), /pw/);
});
