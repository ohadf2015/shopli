import './ali-env';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { matchHas } from 'next/dist/shared/lib/router/utils/prepare-destination';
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
  const rules: any[] = await require(path.join(process.cwd(), 'next.config.js')).base.headers();
  const rule = rules.find((r) => r.source === '/api/products/price-check' && r.has);
  const allowed = (origin: string) => {
    const params = matchHas({ headers: { origin } } as any, {}, rule.has);
    return params ? rule.headers[0].value.replace(':origin', params.origin) : null;
  };
  for (const origin of ['https://www.tryshopli.com', 'https://tryshopli.com', 'https://www.aliexpress.com', 'https://he.aliexpress.com', 'https://www.aliexpress.us']) {
    assert.equal(allowed(origin), origin);
  }
  for (const origin of ['https://example.com', 'http://www.tryshopli.com', 'https://eviltryshopli.com', 'https://tryshopli.com.evil.com', 'https://notaliexpress.com', 'https://aliexpress.com.evil.com', 'null']) {
    assert.equal(allowed(origin), null, origin);
  }
  const res = await call(priceCheck, { origin: 'https://www.aliexpress.com' }, 'OPTIONS');
  assert.equal(res.code, 204);
  assert.doesNotMatch(readFileSync('pages/api/products/price-check.ts', 'utf8'), /s-maxage|'public/, 'the CDN drops the allow header from answers it may keep');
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
