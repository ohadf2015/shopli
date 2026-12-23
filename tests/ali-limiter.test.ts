import './ali-env';
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addCalls, asSweep, backoffMs, callsToday, DAILY_CALLS, isLimitError, PAUSES_MS, REFUSALS_TO_PAUSE, type CallCount, type Sweep } from '../lib/ali-limiter';
import { fakeCallsTable } from './fake-calls-table';
import { getOffers, getProductsByIds } from '../lib/aliexpress';
import { sweepPrices } from '../lib/price-sweep';

const LIMITED = { error_response: { type: 'ISV', code: 'ApiCallLimit', msg: 'Api access frequency exceeds the limit. this ban will last 1 seconds' } };
const found = (url: string) => ({
  aliexpress_affiliate_productdetail_get_response: { resp_result: { resp_code: 200, result: { products: { product:
    new URL(url).searchParams.get('product_ids')!.split(',').map((id) => ({ product_id: id, product_title: 'x', target_sale_price: '5', target_sale_price_currency: 'EUR' })) } } } },
});

const realFetch = globalThis.fetch;
const realTimeout = globalThis.setTimeout;
afterEach(() => { globalThis.fetch = realFetch; globalThis.setTimeout = realTimeout; });

/** The real client over a fake network; its waits return at once and are not measured here. */
function network(reply: (url: string, n: number) => unknown) {
  const state = { calls: 0 };
  globalThis.fetch = (async (url: string) => ({ json: async () => reply(url, state.calls++) })) as unknown as typeof fetch;
  globalThis.setTimeout = ((fn: () => void, ms = 0) => realTimeout(fn, ms > 3000 ? ms : 0)) as typeof setTimeout;
  return state;
}
const instantly = (waits: number[]) => async (ms: number) => { waits.push(ms); };
const batches = (n: number) => Array.from({ length: n }, (_, i) => ({ region: 'eu', ids: [String(1005000000000000 + i)] }));

test('only a frequency refusal counts as one', () => {
  assert.equal(isLimitError(LIMITED), true);
  assert.equal(isLimitError({ error_response: { code: 'AppApiCallLimit', msg: '' } }), true);
  assert.equal(isLimitError({ error_response: { code: 'IllegalAccessToken', msg: 'expired' } }), false);
  assert.equal(isLimitError(null), false);
});

test('waits double, carry jitter and never undercut the ban AliExpress names', () => {
  assert.deepEqual([0, 1, 2].map((n) => backoffMs(n, LIMITED, () => 0)), [1000, 2000, 4000]);
  assert.ok(backoffMs(0, LIMITED, () => 0.5) > backoffMs(0, LIMITED, () => 0.1));
  assert.equal(backoffMs(0, { error_response: { msg: 'this ban will last 9 seconds' } }, () => 0), 9000);
  assert.equal(backoffMs(20, LIMITED, () => 1), 30_000);
});

test('every call refused: the price sweep stops and reports instead of working through the queue', async () => {
  const net = network(() => LIMITED);
  const waits: number[] = [];
  const run = await asSweep('test', (sweep) => sweepPrices(batches(5000), sweep, () => true, async () => true), instantly(waits));
  assert.ok(run.stopped, 'the run says it stopped');
  assert.ok(run.refused > 0);
  assert.equal(run.refused, run.calls);
  assert.equal(run.priced, 0);
  const most = REFUSALS_TO_PAUSE * (PAUSES_MS.length + 1) + 30;
  assert.ok(net.calls <= most, `${net.calls} calls for 5000 batches, expected at most ${most}`);
});

test('a job that ignores the stop flag still cannot reach AliExpress once stopped', async () => {
  const net = network(() => LIMITED);
  await asSweep('test', async (sweep) => {
    for (let i = 0; i < 200; i++) await getProductsByIds([String(1005000000100000 + i)], 'eu').catch(() => []);
    assert.equal(sweep.stopped, 'refused');
  }, instantly([]));
  assert.ok(net.calls < 60, `${net.calls} calls`);
});

test('a few refusals among answers do not pause a sweep', async () => {
  network((url) => found(url));
  await getOffers(['1005000000500000'], 'eu');
  const refusedOnce = new Set<string>();
  network((url) => {
    const id = new URL(url).searchParams.get('product_ids')!;
    if (Number(id) % 3 || refusedOnce.has(id)) return found(url);
    refusedOnce.add(id);
    return LIMITED;
  });
  const waits: number[] = [];
  const run = await asSweep('test', (sweep) => sweepPrices(batches(60), sweep, () => true, async () => true), instantly(waits));
  assert.equal(run.stopped, false);
  assert.equal(run.priced, 60);
  assert.equal(run.refused, 20);
});

test('page views are not held back by a stopped sweep', async () => {
  network(() => LIMITED);
  await asSweep('test', async () => { for (let i = 0; i < 100; i++) await getOffers([String(1005000000200000 + i)], 'eu'); }, instantly([]));
  network((url) => found(url));
  assert.equal((await getProductsByIds(['1005000000300000'], 'eu')).length, 1);
});

test('a used-up daily budget stops sweeps before their first call, and a count that cannot be read does not', async () => {
  const net = network((url) => found(url));
  const { sql } = fakeCallsTable();
  const count = (calls: number, refused: number): CallCount[] => [{ method: 'product.query', source: 'other', bot: false, calls, refused }];
  const once = (sweep: Sweep) => getOffers(['1005000000400000'], 'eu').then(() => sweep.stopped);
  assert.equal(await callsToday(async () => { throw new Error('down'); }), 0);
  assert.equal(await asSweep('test', once), false);
  assert.equal(await addCalls(sql, count(DAILY_CALLS - 1, 5)), DAILY_CALLS - 1);
  assert.equal(await asSweep('test', once), false);
  const before = net.calls;
  await addCalls(sql, count(1, 0));
  assert.equal(await asSweep('test', once), 'budget');
  assert.equal(net.calls, before);
});

test('every cron that reads AliExpress runs as a sweep', () => {
  const dir = join(process.cwd(), 'pages/api/cron');
  // Order reports make a handful of calls and money is counted from them; the picks mail reads stored rows only.
  const exempt = ['affiliate-orders.ts', 'affiliate-orders-recent.ts', 'personal-picks.ts'];
  const reads = (file: string, seen = new Set<string>()): boolean => {
    if (seen.has(file)) return false;
    seen.add(file);
    const src = readFileSync(file, 'utf8');
    return [...src.matchAll(/^import (?!type)[^;]*?from '(\.[^']+)'/gm)].some(([, spec]) => {
      const base = join(file, '..', spec);
      if (base.endsWith('lib/aliexpress')) return true;
      try { return reads(`${base}.ts`, seen); } catch { return false; }
    });
  };
  const missing = readdirSync(dir)
    .filter((f) => !exempt.includes(f) && reads(join(dir, f)))
    .filter((f) => !/sweepRoute\('|asSweep\('/.test(readFileSync(join(dir, f), 'utf8')));
  assert.deepEqual(missing, []);
});
