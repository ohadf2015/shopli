import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';

const load = () => require(path.join(process.cwd(), '.test-build/pages/api/cron/price-drop.js'));

function fakeRes() {
  const out: { status: number; body: any } = { status: 0, body: null };
  const res = { setHeader() {}, status(c: number) { out.status = c; return res; }, json(b: unknown) { out.body = b; return res; } };
  return { res, out };
}

async function withEnv<T>(env: Record<string, string | undefined>, f: () => Promise<T>): Promise<T> {
  const saved = { ...process.env };
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await f();
  } finally {
    process.env = saved;
  }
}

test('the live price-drop handler is built with its PostHog reporter connected', () => {
  const { defaultPriceDropDeps } = load();
  assert.equal(typeof defaultPriceDropDeps.report, 'function', 'without it no run ever shows in PostHog');
  assert.equal(typeof defaultPriceDropDeps.fetchPrices, 'function');
  assert.equal(typeof defaultPriceDropDeps.openStore, 'function');
  assert.equal(typeof defaultPriceDropDeps.storedPrice, 'function', 'an item the live lookup misses falls back to our record');
});

test('a run that stops before checking prices still reports why', async () => {
  const { createPriceDropHandler } = load();
  const reported: Array<{ event: string; props: Record<string, unknown> }> = [];
  const handler = createPriceDropHandler({
    openStore: async () => { throw new Error('not reached'); },
    fetchPrices: async () => [],
    report: async (events: typeof reported) => { reported.push(...events); return true; },
  });
  const { res, out } = fakeRes();
  await withEnv({ CRON_SECRET: 's', DATABASE_URL: 'postgres://unused', RESEND_API_KEY: undefined, RESEND_FROM_EMAIL: undefined }, () =>
    handler({ query: {}, headers: { authorization: 'Bearer s' } }, res));
  assert.equal(out.status, 503);
  assert.deepEqual(reported.map((e) => [e.event, e.props.stopped]), [['price_drop_run', 'no_mail']]);
});

test('a run that throws reports it, and a dry run reports nothing', async () => {
  const { createPriceDropHandler } = load();
  const reported: Array<{ event: string; props: Record<string, unknown> }> = [];
  const handler = createPriceDropHandler({
    openStore: async () => { throw new Error('database down'); },
    fetchPrices: async () => [],
    report: async (events: typeof reported) => { reported.push(...events); return true; },
  });
  const env = { CRON_SECRET: 's', DATABASE_URL: 'postgres://unused', RESEND_API_KEY: 'k', RESEND_FROM_EMAIL: 'x@example.com' };
  const live = fakeRes();
  await withEnv(env, () => handler({ query: {}, headers: { authorization: 'Bearer s' } }, live.res));
  assert.equal(live.out.status, 500);
  assert.deepEqual(reported.map((e) => e.props.stopped), ['error']);
  const dry = fakeRes();
  await withEnv(env, () => handler({ query: { dry: '1' }, headers: { authorization: 'Bearer s' } }, dry.res));
  assert.equal(reported.length, 1, 'a dry run by hand adds nothing to the record');
});
