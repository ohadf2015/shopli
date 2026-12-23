import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getProductsByIds } from '../lib/aliexpress';
import handler from '../pages/api/products/by-ids';

let visitor = 0;
const ask = async (id: string, region = 'uk') => {
  const res = {
    headers: {} as Record<string, string>, body: null as any,
    setHeader(k: string, v: string) { this.headers[k] = v; },
    status() { return this; },
    json(body: unknown) { this.body = body; },
  };
  await handler({ method: 'GET', headers: { 'x-real-ip': `visitor-${++visitor}` }, query: { ids: id, region, offer: '1' } } as any, res as any);
  return res;
};

/** AliExpress as it hangs: no answer, ever. A cancelled call ends, as a real one does. */
async function withAliExpress(answer: (id: string, n: number) => unknown, run: (seen: { calls: number; cancelled: number; most: number }) => Promise<void>, delay = 0) {
  const real = globalThis.fetch;
  const seen = { calls: 0, cancelled: 0, most: 0 };
  let open = 0;
  // An open socket keeps a real server running until its time limit; this stands in for one.
  const socket = setTimeout(() => {}, 20_000);
  globalThis.fetch = ((url: string, init?: RequestInit) => new Promise((resolve, reject) => {
    const reply = answer(new URL(url).searchParams.get('product_ids')!, ++seen.calls);
    seen.most = Math.max(seen.most, ++open);
    if (reply) return void setTimeout(() => { open--; resolve(Response.json(reply)); }, delay);
    init?.signal?.addEventListener('abort', () => { open--; seen.cancelled++; reject(init.signal!.reason); });
  })) as typeof fetch;
  try {
    await run(seen);
  } finally {
    clearTimeout(socket);
    globalThis.fetch = real;
  }
}
const sold = (id: string) => ({ aliexpress_affiliate_productdetail_get_response: { resp_result: { resp_code: 200, result: { products: { product: [
  { product_id: id, product_title: 'Lamp', target_sale_price: '9.99', target_sale_price_currency: 'GBP' },
] } } } } });

test('sixty visitors of one product share a call that never answers, and it is cancelled after three seconds', { timeout: 20_000 }, async () => {
  await withAliExpress(() => null, async (seen) => {
    const from = Date.now();
    const answers = await Promise.all(Array.from({ length: 60 }, () => ask('1005000000000001')));
    const took = Date.now() - from;
    assert.ok(took >= 2900 && took < 3600, `${took} ms`);
    assert.deepEqual(seen, { calls: 1, cancelled: 1, most: 1 });
    for (const a of answers) {
      assert.equal(a.body.success, false, 'a check without an answer is not "not sold here"');
      assert.equal(a.headers['Cache-Control'], 'no-store');
    }
  });
});

test('a refused call that is waiting to try again is given up in time too', { timeout: 20_000 }, async () => {
  const refused = { error_response: { code: 'ApiCallLimit' } };
  await withAliExpress(() => refused, async (seen) => {
    const from = Date.now();
    assert.equal((await ask('1005000000000200')).body.success, false);
    const took = Date.now() - from;
    assert.ok(took >= 2900 && took < 3150, `${took} ms`);
    assert.equal(seen.calls, 1);
  }, 2000);
});

test('checks of sixty products queue for a slot no longer than three seconds, and leave the slots free', { timeout: 20_000 }, async () => {
  const ids = Array.from({ length: 60 }, (_, i) => String(1005000000000100 + i));
  await withAliExpress(() => null, async (seen) => {
    const from = Date.now();
    const answers = await Promise.all(ids.map((id) => ask(id)));
    const took = Date.now() - from;
    assert.ok(took < 3600, `${took} ms`);
    assert.ok(answers.every((a) => !a.body.success));
    assert.equal(seen.cancelled, seen.calls);
    assert.equal(seen.most, 10, 'the limit on calls at once holds');
  });
  await withAliExpress(sold, async () => {
    const answers = await Promise.all(ids.map((id) => ask(id)));
    assert.ok(answers.every((a) => a.body.products[0]?.price === 9.99));
  });
});

test('another region is another check, and a finished one is asked again', async () => {
  await withAliExpress(sold, async (seen) => {
    await Promise.all([ask('1005000000000300', 'uk'), ask('1005000000000300', 'uk'), ask('1005000000000300', 'us')]);
    assert.equal(seen.calls, 2);
    await ask('1005000000000300', 'uk');
    assert.equal(seen.calls, 3);
  });
});

test('a check waiting behind slow page lookups gives up in time and leaves its place to the next', { timeout: 20_000 }, async () => {
  const live = '1005000000000999';
  await withAliExpress((id) => (id === live ? sold(id) : null), async () => {
    const pages = Array.from({ length: 10 }, (_, i) => getProductsByIds([`${1005000000000400 + i}`, `${1005000000000500 + i}`], 'uk'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    const from = Date.now();
    const checks = Array.from({ length: 10 }, (_, i) => ask(String(1005000000000600 + i)).then((a) => ({ ok: a.body.success, ms: Date.now() - from })));
    const next = getProductsByIds([live], 'uk').then((found) => ({ found, ms: Date.now() - from }));
    for (const c of await Promise.all(checks)) assert.ok(!c.ok && c.ms < 3150, `${c.ms} ms`);
    const { found, ms } = await next;
    assert.ok(found.length === 1 && ms < 4000, `${ms} ms`);
    await Promise.all(pages);
  });
});
