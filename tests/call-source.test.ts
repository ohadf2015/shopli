import './ali-env';
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { NextApiRequest, NextApiResponse } from 'next';
import { addCalls, asSweep, callsToday, flushCalls } from '../lib/ali-limiter';
import { getOffers, searchAliExpress } from '../lib/aliexpress';
import { CALL_SOURCES, tagged } from '../lib/call-source';
import byIds from '../pages/api/products/by-ids';
import { fakeCallsTable, type Row } from './fake-calls-table';

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const LIMITED = { error_response: { code: 'ApiCallLimit', msg: 'this ban will last 1 seconds' } };
const EMPTY = { aliexpress_affiliate_productdetail_get_response: { resp_result: { resp_code: 405, result: {} } } };
const day = new Date().toISOString().slice(0, 10);

const realFetch = globalThis.fetch;
const realTimeout = globalThis.setTimeout;
let reply: unknown = EMPTY;
beforeEach(async () => {
  reply = EMPTY;
  globalThis.fetch = (async () => ({ json: async () => reply })) as unknown as typeof fetch;
  globalThis.setTimeout = ((fn: () => void, ms = 0) => realTimeout(fn, ms > 3000 ? ms : 0)) as typeof setTimeout;
  await flushCalls(fakeCallsTable().sql);
});
afterEach(() => { globalThis.fetch = realFetch; globalThis.setTimeout = realTimeout; });

const ask = () => getOffers(['1005000000000001'], 'eu');
const from = (ua: string | undefined, more = {}) => ({ headers: { 'user-agent': ua, ...more } });
async function stored(): Promise<Row[]> {
  const { sql, rows } = fakeCallsTable();
  await flushCalls(sql);
  return rows;
}

test('a call is counted under the page, handler or job that made it', async () => {
  for (const source of CALL_SOURCES) {
    if (source.startsWith('cron:')) await asSweep(source.slice(5), ask);
    else if (source !== 'other') await tagged(source, ask as (...args: unknown[]) => unknown)({ req: from(CHROME) });
  }
  const rows = await stored();
  assert.deepEqual(rows.map((r) => r.source).sort(), CALL_SOURCES.filter((s) => s !== 'other').sort());
  assert.ok(rows.every((r) => r.method === 'productdetail.get' && r.calls === 1 && !r.bot));
});

test('an untagged call and an unknown job count as other', async () => {
  await ask();
  await asSweep('not-a-job', ask);
  assert.deepEqual(await stored(), [{ day, method: 'productdetail.get', source: 'other', bot: false, calls: 2, refused: 0 }]);
});

test('a real handler tells a crawler from a visitor, an assistant and our own requests', async () => {
  process.env.CRON_SECRET = 'secret';
  const res = { setHeader: () => res, status: () => res, json: () => res, end: () => res, send: () => res } as unknown as NextApiResponse;
  const visit = async (req: object, id: string) => {
    await byIds({ method: 'GET', query: { ids: id, region: 'eu' }, ...req } as unknown as NextApiRequest, res);
    const seen = new Set((await stored()).map((r) => `${r.source} ${r.bot}`));
    return [...seen];
  };
  assert.deepEqual(await visit(from(GOOGLEBOT), '1005000000000011'), ['card true']);
  assert.deepEqual(await visit(from(CHROME), '1005000000000012'), ['card false']);
  assert.deepEqual(await visit(from('Mozilla/5.0; compatible; ChatGPT-User/1.0; +https://openai.com/bot'), '1005000000000013'), ['card false']);
  assert.deepEqual(await visit(from('node', { authorization: 'Bearer secret' }), '1005000000000014'), ['card false']);
  assert.deepEqual(await visit(from('ShopliPrewarm/1.0'), '1005000000000015'), ['cron:prewarm false']);
});

test('refused calls and calls made after a wait keep their labels, and requests at the same time do not mix', async () => {
  reply = LIMITED;
  await Promise.all([
    tagged('pdp', (_ctx: object) => searchAliExpress('lamp', 'eu'))({ req: from(GOOGLEBOT) }),
    tagged('search', ask as (...args: unknown[]) => unknown)({ req: from(CHROME) }),
  ]);
  const rows = (await stored()).sort((a, b) => a.method.localeCompare(b.method));
  assert.deepEqual(rows.map(({ method, source, bot }) => ({ method, source, bot })), [
    { method: 'product.query', source: 'pdp', bot: true },
    { method: 'productdetail.get', source: 'search', bot: false },
  ]);
  assert.ok(rows.every((r) => r.refused === r.calls && r.calls >= 2));
});

test('a page rendered through another entry keeps the outer label', async () => {
  const inner = tagged('home', ask as (...args: unknown[]) => unknown);
  await tagged('api', inner)(from(CHROME));
  assert.deepEqual((await stored()).map((r) => r.source), ['api']);
});

test('the budget counts every label of the day, the unlabelled row included, and no other day', async (t) => {
  const row = (source: string, calls: number, on = day): Row => ({ day: on, method: 'unknown', source, bot: false, calls, refused: 0 });
  const { sql, rows } = fakeCallsTable([row('unknown', 1000), row('pdp', 30), row('card', 4), row('unknown', 9999, '2026-01-01')]);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 120_000 });
  const now = new Date().toISOString().slice(0, 10);
  for (const r of rows) if (r.day === day) r.day = now;
  assert.equal(await callsToday(sql), 1034);
  assert.equal(await addCalls(sql, [
    { method: 'product.query', source: 'pdp', bot: true, calls: 5, refused: 1 },
    { method: 'link.generate', source: 'go', bot: false, calls: 1, refused: 0 },
  ]), 1040);
  assert.equal(await callsToday(sql), 1040);
});

test('a flush is one statement however many labels it carries', async () => {
  await ask();
  await tagged('pdp', ask as (...args: unknown[]) => unknown)({ req: from(CHROME) });
  const { sql, rows, statements } = fakeCallsTable();
  await flushCalls(sql);
  assert.equal(rows.length, 2);
  assert.equal(statements.filter((s) => !s.includes('DO $$')).length, 1);
});

test('a count that cannot be stored is logged and thrown at nobody', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  await ask();
  await flushCalls(async () => { throw new Error('down'); });
  assert.match(String(warn.mock.calls[0].arguments[1]), /"calls":1.*down/);
});

test('every page and handler that can reach AliExpress labels its calls', () => {
  const root = process.cwd();
  const file = (from: string, spec: string) =>
    ['.ts', '.tsx', '.js', '/index.ts', '/index.tsx'].map((ext) => join(dirname(from), spec) + ext).find((f) => existsSync(f) && statSync(f).isFile());
  const reaches = (f: string, seen = new Set<string>()): boolean => {
    if (f === join(root, 'lib/aliexpress.ts')) return true;
    if (seen.has(f)) return false;
    seen.add(f);
    return [...readFileSync(f, 'utf8').matchAll(/(?:^import (?!type)[^;]*?from |^export [^;]*?from |import\(|require\()'(\.[^']+)'/gm)]
      .some(([, spec]) => { const next = file(f, spec); return !!next && reaches(next, seen); });
  };
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
  // These import something that sits beside a call, and make none.
  const silent = ['pages/agents.tsx', 'pages/llms.txt.tsx', 'pages/sitemap.xml.tsx', 'pages/api/mcp/server-card.ts', 'pages/api/cron/personal-picks.ts',
    'pages/api/cron/affiliate-orders.ts', 'pages/api/cron/affiliate-orders-recent.ts'];
  const untagged = walk(join(root, 'pages'))
    .filter((f) => /getServerSideProps|getStaticProps/.test(readFileSync(f, 'utf8')) || f.includes('/api/'))
    .filter((f) => !silent.includes(f.slice(root.length + 1)) && reaches(f))
    .filter((f) => !/tagged\('|sweepRoute\('|asSweep\('/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(untagged, []);
});

test('two instances prepare the table at once, each only once, and try again after a failure', async () => {
  const path = require.resolve('../lib/ali-limiter');
  const held = require.cache[path];
  const instance = (): typeof import('../lib/ali-limiter') => { delete require.cache[path]; return require(path); };
  const [a, b] = [instance(), instance()];
  require.cache[path] = held;
  await assert.rejects(a.ensureCallsTable(async () => { throw new Error('down'); }));
  const { sql, statements } = fakeCallsTable();
  await Promise.all([a, b, a, b].map((i) => i.ensureCallsTable(sql)));
  assert.equal(statements.length, 2);
});
