import './ali-env';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mayReadPrices } from '../lib/price-check-origin';
import { OWN_DATA_LIMIT, PRODUCT_LIMIT } from '../lib/rate-limit';
import priceCheck from '../pages/api/products/price-check';
import byIds from '../pages/api/products/by-ids';
import hot from '../pages/api/products/hot';
import search from '../pages/api/products/search';
import picks from '../pages/api/products/picks';
import similar from '../pages/api/products/similar';
import cheapest from '../pages/api/products/cheapest';
import feed from '../pages/api/feed';

const realFetch = globalThis.fetch;
before(() => { globalThis.fetch = (async () => Response.json({})) as typeof fetch; });
after(() => { globalThis.fetch = realFetch; });

async function call(handler: any, headers: Record<string, string> = {}, method = 'GET') {
  const res: any = {
    code: 200, headers: {} as Record<string, unknown>, body: null,
    setHeader(k: string, v: unknown) { this.headers[k.toLowerCase()] = v; return this; },
    status(c: number) { this.code = c; return this; },
    json(b: unknown) { this.body = b; return this; },
    end() { return this; },
  };
  await handler({ method, headers, query: {}, socket: {} }, res);
  return res;
}

test('only Shopli and AliExpress item pages may read the price check from a browser', async () => {
  for (const origin of ['https://www.tryshopli.com', 'https://tryshopli.com', 'https://www.aliexpress.com', 'https://he.aliexpress.com', 'https://www.aliexpress.us']) {
    const res = await call(priceCheck, { origin });
    assert.equal(res.headers['access-control-allow-origin'], origin);
    assert.equal(res.headers.vary, 'Origin');
  }
  for (const origin of ['https://example.com', 'http://www.tryshopli.com', 'https://eviltryshopli.com', 'https://tryshopli.com.evil.com', 'https://notaliexpress.com', 'https://aliexpress.com.evil.com', 'null']) {
    assert.equal(mayReadPrices(origin), false, origin);
    assert.equal((await call(priceCheck, { origin })).headers['access-control-allow-origin'], undefined, origin);
  }
  assert.equal((await call(priceCheck)).headers['access-control-allow-origin'], undefined);
  assert.equal((await call(priceCheck, { origin: 'https://www.aliexpress.com' }, 'OPTIONS')).code, 204);
});

for (const [name, handler, limit] of [
  ['price-check', priceCheck, PRODUCT_LIMIT], ['by-ids', byIds, PRODUCT_LIMIT], ['hot', hot, PRODUCT_LIMIT], ['search', search, PRODUCT_LIMIT],
  ['similar', similar, PRODUCT_LIMIT], ['cheapest', cheapest, PRODUCT_LIMIT], ['picks', picks, OWN_DATA_LIMIT], ['feed', feed, OWN_DATA_LIMIT],
] as const) {
  test(`${name} slows one address down and nobody else, and the refusal is not cached`, { timeout: 60_000 }, async () => {
    const from = (ip: string) => call(handler, { 'x-real-ip': ip });
    const burst = await Promise.all(Array.from({ length: limit.burst }, () => from('1.1.1.1')));
    assert.ok(burst.every((r) => r.code !== 429));
    let refused: any;
    for (let i = 0; i < 40 && refused?.code !== 429; i++) refused = await from('1.1.1.1');
    assert.equal(refused.code, 429);
    assert.equal(refused.headers['cache-control'], 'no-store');
    assert.notEqual(refused.body.gone, true);
    assert.notEqual((await from('2.2.2.2')).code, 429);
  });
}
