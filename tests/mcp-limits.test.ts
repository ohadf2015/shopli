import './ali-env';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { handleMcp } from '../lib/mcp';
import { PRODUCT_LIMIT } from '../lib/rate-limit';
import mcp from '../pages/api/mcp';
import markdown from '../pages/api/products/markdown';
import { findAlternatives, TRANSLATIONS_A_DAY } from '../lib/alternative-live';

const realFetch = globalThis.fetch;
let models = 0;
before(() => {
  process.env.OPENROUTER_API_KEY = 'k';
  globalThis.fetch = (async (url: any) => {
    if (!String(url).includes('openrouter')) return Response.json({});
    models++;
    return Response.json({ choices: [{ message: { content: 'hair brush' } }] });
  }) as typeof fetch;
});
after(() => { globalThis.fetch = realFetch; delete process.env.OPENROUTER_API_KEY; });

async function call(handler: any, ip: string, req: object) {
  const res: any = {
    code: 200, headers: {} as Record<string, unknown>, body: null,
    setHeader(k: string, v: unknown) { this.headers[k.toLowerCase()] = v; return this; },
    status(c: number) { this.code = c; return this; },
    json(b: unknown) { this.body = b; return this; },
    send(b: unknown) { this.body = b; return this; },
    end() { return this; },
  };
  await handler({ method: 'GET', headers: { 'x-real-ip': ip }, query: {}, socket: {}, ...req }, res);
  return res;
}
const rpc = (method: string, params?: object) => ({ jsonrpc: '2.0', id: 1, method, params });
const estimate = rpc('tools/call', { name: 'israel_import_tax', arguments: { price: 10 } });

test('a batch holds ten messages at most', async () => {
  let runs = 0;
  const tool = { name: 't', title: 't', description: 't', inputSchema: {}, run: async () => { runs++; return { ok: true }; } };
  const info = { name: 'x', title: 'x', version: '1', instructions: '' };
  const batch = (n: number) => handleMcp(Array.from({ length: n }, () => rpc('tools/call', { name: 't' })), [tool], info);
  assert.equal(((await batch(10)) as object[]).length, 10);
  assert.equal(((await batch(11)) as any).error.code, -32600);
  assert.equal(runs, 10);
});

test('tool calls are counted one by one; listing tools never is', async () => {
  const post = (ip: string, body: unknown) => call(mcp, ip, { method: 'POST', body });
  for (let i = 0; i < PRODUCT_LIMIT.burst / 10; i++) assert.equal((await post('1.1.1.1', Array(10).fill(estimate))).code, 200);
  const refused = await post('1.1.1.1', Array(10).fill(estimate));
  assert.equal(refused.code, 429);
  assert.ok(refused.headers['retry-after']);
  assert.equal(refused.body.error.code, -32000);
  assert.equal((await post('1.1.1.1', rpc('tools/list'))).code, 200);
  assert.equal((await post('2.2.2.2', estimate)).code, 200);
});

test('a product nobody saved is looked up a limited number of times for one address', { timeout: 60_000 }, async () => {
  const from = (ip: string) => call(markdown, ip, { query: { region: 'us', id: '1005012308444855' } });
  const answers = await Promise.all(Array.from({ length: PRODUCT_LIMIT.burst + 20 }, () => from('1.1.1.1')));
  const refused = answers.find((r) => r.code === 429);
  assert.ok(refused);
  assert.equal(refused.headers['cache-control'], 'no-store');
  assert.notEqual((await from('2.2.2.2')).code, 429);
});

test('translations stop at the daily number', { timeout: 120_000 }, async () => {
  for (let i = 0; i < TRANSLATIONS_A_DAY + 20; i++) await findAlternatives(`מברשת ${i}`, 'il', 1);
  assert.ok(models <= TRANSLATIONS_A_DAY + 1, `${models} calls`);
  assert.deepEqual(await findAlternatives('מברשת חדשה', 'il', 1), { ok: false, error: 'no_translation', label: 'מברשת חדשה' });
});
