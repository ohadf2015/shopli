import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinLookups, OFFERS_PER_CALL } from '../lib/join-lookups';

const answer = (ids: string[]) => ({
  aliexpress_affiliate_productdetail_get_response: {
    resp_result: { resp_code: 200, result: { current_record_count: ids.length, products: { product: ids.map((product_id) => ({ product_id: Number(product_id) })) } } },
  },
});
const idsIn = (body: any) =>
  (body.aliexpress_affiliate_productdetail_get_response.resp_result.result.products.product ?? []).map((p: any) => String(p.product_id));

function recorder(reply: (ids: string[]) => unknown = answer) {
  const calls: Array<{ country: string; ids: string[] }> = [];
  const one = joinLookups(async (p) => {
    const ids = p.product_ids.split(',');
    calls.push({ country: p.country, ids });
    return reply(ids);
  });
  return { calls, one: (product_ids: string, country = 'IL') => one({ method: 'm', country, product_ids }) };
}

test('lookups made together share a call and each gets only its own product', async () => {
  const { calls, one } = recorder((ids) => answer(ids.filter((id) => id !== '2')));
  const got = await Promise.all(['1', '2', '3', '1'].map((id) => one(id)));
  assert.deepEqual(calls.map((c) => c.ids), [['1', '2', '3']]);
  assert.deepEqual(got.map(idsIn), [['1'], [], ['3'], ['1']]);
});

test('countries never share a call, and a full one is sent without waiting for more', async () => {
  const { calls, one } = recorder();
  const ids = Array.from({ length: OFFERS_PER_CALL + 1 }, (_, i) => String(i + 1));
  const got = await Promise.all([...ids.map((id) => one(id)), one('1', 'DE')]);
  assert.deepEqual(calls.map((c) => [c.country, c.ids.length]).sort(), [['DE', 1], ['IL', 1], ['IL', OFFERS_PER_CALL]]);
  assert.deepEqual(got.map(idsIn).flat(), [...ids, '1']);
});

test('a throttled call reaches every product that shared it as a failure, and the next lookup asks again', async () => {
  const limited = { error_response: { code: 'ApiCallLimit' } };
  let down = true;
  const { calls, one } = recorder((ids) => (down ? limited : answer(ids)));
  assert.deepEqual(await Promise.all([one('1'), one('2')]), [limited, limited]);
  down = false;
  assert.deepEqual(idsIn(await one('1')), ['1']);
  assert.equal(calls.length, 2);
});
