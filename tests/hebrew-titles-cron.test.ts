import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

const handler = require(path.join(process.cwd(), '.test-build/pages/api/cron/hebrew-titles.js')).default;
const store = require(path.join(process.cwd(), '.test-build/lib/hebrew-titles.js'));

async function run(reply: () => Promise<Response>) {
  const realFetch = global.fetch;
  const realTimeout = global.setTimeout;
  process.env.CRON_SECRET = 's';
  process.env.AI_GATEWAY_API_KEY = 'k';
  store.getProductsMissingHebrewTitles = async () => [{ id: '1', title: 'כבל טעינה ארוך מאוד Baseus', productType: '' }];
  store.saveHebrewTitles = async (rows: unknown[]) => rows.length;
  global.fetch = reply as typeof fetch;
  global.setTimeout = ((f: () => void) => realTimeout(f, 0)) as typeof setTimeout;
  let status = 0;
  let body: any;
  const res = { setHeader() {}, status(c: number) { status = c; return this; }, json(b: unknown) { body = b; return this; } };
  try {
    await handler({ query: {}, headers: { authorization: 'Bearer s' } }, res);
  } finally {
    global.fetch = realFetch;
    global.setTimeout = realTimeout;
  }
  return { status, body };
}

const answer = (content: string) => async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }));

test('a model that never answers fails the run', async () => {
  const { status, body } = await run(async () => new Response('{"error":{"message":"429"}}', { status: 429 }));
  assert.equal(status, 502);
  assert.equal(body.saved, 0);
});

test('titles the gate rejects are not a failure', async () => {
  const { status, body } = await run(answer('[{"id":"1","title":"כבל Anker"}]'));
  assert.equal(status, 200);
  assert.equal(body.saved, 0);
});
