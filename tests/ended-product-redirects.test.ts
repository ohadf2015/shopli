import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

const nextConfig = require(path.join(process.cwd(), 'next.config.js')).base;
const { endedProduct } = require(path.join(process.cwd(), 'lib/ended-products.js'));

test('an ended listing that AI answers link to goes to a live search for the same kind of product', async () => {
  const redirects: Array<{ source: string; destination: string; permanent: boolean }> =
    await nextConfig.redirects();
  for (const id of ['3256809322622768', '1005010044108059']) assert.ok(redirects.some((r) => r.source.endsWith(`/product/${id}`)), id);
  const rule = redirects.find((r) => r.source.endsWith('/product/1005011681039717'));
  assert.ok(rule);
  assert.equal(rule.source, '/:region/product/1005011681039717');
  assert.equal(rule.destination, '/:region/search?q=softbox%20lighting%20kit&ended=1005011681039717');
  // Not permanent: a listing that comes back is simply dropped from the list.
  assert.equal(rule.permanent, false);
});

test('the search page names the ended listing only for an id on the list', () => {
  assert.equal(endedProduct('1005011681039717').name.en, 'Andoer softbox light kit');
  assert.equal(endedProduct('1005012466633371'), null);
  assert.equal(endedProduct(undefined), null);
  assert.equal(endedProduct('__proto__'), null);
  assert.equal(endedProduct(['1005011681039717']), null);
});
