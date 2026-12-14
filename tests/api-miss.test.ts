import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmedEmpty } from '../lib/api-cache';

const DETAIL = 'aliexpress.affiliate.productdetail.get';
const body = (method: string, resp_result: unknown) => ({ [`${method.replace(/\./g, '_')}_response`]: { resp_result } });
const EMPTY = (method: string) => body(method, { resp_code: 200, result: { current_record_count: 0, products: {} } });

test('only an answered "no such product" counts as empty', () => {
  assert.equal(confirmedEmpty(EMPTY(DETAIL)), true);
  assert.equal(confirmedEmpty(body('aliexpress.affiliate.product.query', { resp_code: 405, resp_msg: 'The result is empty' })), true);
  assert.equal(confirmedEmpty({}), false);
  assert.equal(confirmedEmpty(null), false);
  assert.equal(confirmedEmpty({ error_response: { code: 'ApiCallLimit' } }), false);
  assert.equal(confirmedEmpty(body(DETAIL, { resp_code: 500 })), false);
  assert.equal(confirmedEmpty(body(DETAIL, { resp_code: 200, result: { products: { product: [{ product_id: 1 }] } } })), false);
});

test('card price checks remember a gone listing; the product page still asks, and a throttled answer is not remembered', async () => {
  process.env.DATABASE_URL = 'postgresql://u:p@db.invalid/x';
  const realFetch = globalThis.fetch;
  const stored = new Map<string, unknown>();
  let asked = 0;
  let answer: (method: string) => unknown = EMPTY;
  globalThis.fetch = (async (url: any, init?: any) => {
    if (String(url).startsWith('https://api-sg.aliexpress.com/')) {
      asked++;
      return Response.json(answer(new URL(String(url)).searchParams.get('method')!));
    }
    assert.match(String(url), /\.invalid\//);
    const { query, params } = JSON.parse(init.body);
    let rows: unknown[][] = [];
    if (/INSERT INTO api_cache/.test(query)) stored.set(params[0], JSON.parse(params[1] ?? '{}'));
    else if (/SELECT body/.test(query) && stored.has(params[0])) rows = [[JSON.stringify(stored.get(params[0])), 't', String(Date.now() + 60_000)]];
    return Response.json({
      command: 'SELECT', rowCount: rows.length, rows,
      fields: [{ name: 'body', dataTypeID: 3802 }, { name: 'fresh', dataTypeID: 16 }, { name: 'until', dataTypeID: 20 }],
    });
  }) as typeof fetch;
  try {
    const { getProductsByIds } = await import('../lib/aliexpress');
    const check = (id: string, opts?: { offerOnly: boolean }) => getProductsByIds([id], 'de', opts);

    assert.deepEqual(await check('1', { offerOnly: true }), []);
    assert.equal(asked, 2);
    assert.deepEqual(await check('1', { offerOnly: true }), []);
    assert.equal(asked, 2, 'the second render asks AliExpress nothing');
    await check('1');
    assert.equal(asked, 4, 'the product page lookup ignores the remembered miss');

    const misses = () => [...stored.keys()].filter((k) => k.startsWith('miss:')).length;
    assert.equal(misses(), 1);
    await check('2');
    assert.equal(misses(), 1, 'only a price check records one');

    answer = (m) => (m === DETAIL ? EMPTY(m) : body(m, { resp_code: 500 }));
    asked = 0;
    await check('3', { offerOnly: true });
    await check('3', { offerOnly: true });
    assert.equal(asked, 4, 'an unclear answer is asked again');
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.DATABASE_URL;
  }
});
