import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answeredWithout } from '../lib/api-cache';

const DETAIL = 'aliexpress.affiliate.productdetail.get';
const body = (method: string, resp_result: unknown) => ({ [`${method.replace(/\./g, '_')}_response`]: { resp_result } });
const EMPTY = (method: string) => body(method, { resp_code: 200, result: { current_record_count: 0, products: {} } });
// What product.query really sends for a listing that is gone: some other product, and millions of matches.
const UNRELATED = (method: string) => body(method, { resp_code: 200, result: { total_record_count: 13805560, products: { product: [{ product_id: 999, product_title: 'Brooch', target_sale_price: '3' }] } } });

test('only an answer that leaves the listing out counts as gone', () => {
  assert.equal(answeredWithout(EMPTY(DETAIL), '1'), true);
  assert.equal(answeredWithout(body('aliexpress.affiliate.product.query', { resp_code: 405, resp_msg: 'The result is empty' }), '1'), true);
  assert.equal(answeredWithout({}, '1'), false);
  assert.equal(answeredWithout(null, '1'), false);
  assert.equal(answeredWithout({ error_response: { code: 'ApiCallLimit' } }, '1'), false);
  assert.equal(answeredWithout(body(DETAIL, { resp_code: 500 }), '1'), false);
  assert.equal(answeredWithout(body(DETAIL, { resp_code: 200, result: { products: { product: [{ product_id: 1 }] } } }), '1'), false);
  assert.equal(answeredWithout(UNRELATED('aliexpress.affiliate.product.query'), '1'), true);
});

// A second function instance: same database, empty memory.
async function anotherInstance(): Promise<typeof import('../lib/aliexpress')> {
  for (const m of ['../lib/aliexpress', '../lib/api-cache']) delete require.cache[require.resolve(m)];
  return require('../lib/aliexpress');
}

test('card price checks remember a gone listing; the product page still asks, and a throttled answer is not remembered', async () => {
  process.env.DATABASE_URL = 'postgresql://u:p@db.invalid/x';
  const realFetch = globalThis.fetch;
  const stored = new Map<string, unknown>();
  let asked = 0;
  let fresh = true;
  const replies = new Map<string, (method: string) => unknown>();
  globalThis.fetch = (async (url: any, init?: any) => {
    if (String(url).startsWith('https://api-sg.aliexpress.com/')) {
      asked++;
      const q = new URL(String(url)).searchParams;
      return Response.json((replies.get(q.get('product_ids')!) ?? EMPTY)(q.get('method')!));
    }
    assert.match(String(url), /\.invalid\//);
    const { query, params } = JSON.parse(init.body);
    let rows: unknown[][] = [];
    if (/INSERT INTO api_cache/.test(query)) stored.set(params[0], JSON.parse(params[1] ?? '{}'));
    else if (/SELECT body/.test(query) && stored.has(params[0])) rows = [[JSON.stringify(stored.get(params[0])), fresh ? 't' : 'f', String(Date.now() + 60_000)]];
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

    const unclear: Record<string, (m: string) => unknown> = {
      'an error code on the second call': (m) => (m === DETAIL ? EMPTY(m) : body(m, { resp_code: 500 })),
      'a rate limit on the first call': (m) => (m === DETAIL ? { error_response: { code: 'ApiCallLimit' } } : EMPTY(m)),
      'a rate limit on the second call': (m) => (m === DETAIL ? EMPTY(m) : { error_response: { code: 'ApiCallLimit' } }),
      'a timeout on the first call': (m) => { if (m === DETAIL) throw new DOMException('timed out', 'TimeoutError'); return EMPTY(m); },
      'a timeout on the second call': (m) => { if (m !== DETAIL) throw new DOMException('timed out', 'TimeoutError'); return EMPTY(m); },
    };
    let id = 10;
    await Promise.all(Object.entries(unclear).map(async ([why, reply]) => {
      const mine = String(id++);
      replies.set(mine, reply);
      assert.deepEqual(await check(mine, { offerOnly: true }), [], why);
      assert.equal(misses(), 1, `${why} is not remembered`);
    }));

    replies.set('30', (m) => (m === DETAIL ? EMPTY(m) : UNRELATED(m)));
    assert.deepEqual(await check('30', { offerOnly: true }), []);
    assert.equal(misses(), 2, 'an unrelated product in the fallback means gone too');

    const back = (m: string) => body(m, { resp_code: 200, result: { products: { product: [{ product_id: 20, product_title: 'Lamp', target_sale_price: '9.50', promotion_link: 'https://s.click.aliexpress.com/e/x' }] } } });
    await check('20', { offerOnly: true });
    assert.equal(misses(), 3);
    replies.set('20', back);
    const page = await check('20');
    assert.equal(page[0]?.price, 9.5, 'the product page sees a returning listing at once');
    for (const k of [...stored.keys()]) if (!k.startsWith('miss:')) stored.delete(k);
    fresh = false;
    const { getProductsByIds: otherInstance } = await anotherInstance();
    assert.deepEqual(await otherInstance(['20'], 'de', { offerOnly: true }), [], 'an ageing miss is served while it is rechecked');
    for (let i = 0; i < 50 && ![...stored.keys()].some((k) => !k.startsWith('miss:')); i++) await new Promise((r) => setTimeout(r, 10));
    fresh = true;
    assert.equal((await otherInstance(['20'], 'de', { offerOnly: true }))[0]?.price, 9.5, 'and the card comes back');
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.DATABASE_URL;
  }
});
