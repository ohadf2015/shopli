import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClick, recordClick } from '../lib/click-log';
import { fromOurPage } from '../lib/offsite-click';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test('a noreferrer buy link from our page is not counted a second time by the redirect', () => {
  const host = 'www.tryshopli.com';
  assert.equal(fromOurPage({ host, 'sec-fetch-site': 'same-origin' }), true);
  assert.equal(fromOurPage({ host, referer: `https://${host}/il/product/1` }), true);
  for (const h of [{ host }, { host, 'sec-fetch-site': 'none' }, { host, 'sec-fetch-site': 'cross-site', referer: 'https://t.me/x' }, { host, referer: 'junk' }]) {
    assert.equal(fromOurPage(h), false, JSON.stringify(h));
  }
});

test('parseClick keeps a plausible click and drops bots and junk', () => {
  const body = JSON.stringify({ product_id: '1005010155060255', path: '/il/product/1005010155060255', placement: 'pdp_sticky' });
  assert.deepEqual(parseClick(body, UA, 'IL'), { productId: '1005010155060255', path: '/il/product/1005010155060255', placement: 'pdp_sticky', country: 'IL' });
  assert.deepEqual(parseClick({ product_id: '1005010155060255', path: 'https://x', placement: '<b>' }, UA, undefined), { productId: '1005010155060255', path: '', placement: null, country: '' });
  for (const bad of ['{', {}, { product_id: 'x' }, null]) assert.equal(parseClick(bad, UA, 'IL'), null);
  assert.equal(parseClick(body, 'Googlebot/2.1', 'IL'), null);
});

test('a failing click write never throws', async () => {
  await recordClick({ productId: '1', path: '', placement: null, country: '' }, async () => { throw new Error('down'); });
});
