import { test } from 'node:test';
import assert from 'node:assert/strict';
import { differenceHash, duplicateQueries, hashDistance, imageHash, isSameItem, specsAgree } from '../lib/duplicates';

const hash = '10'.repeat(32);
const base = { id: '1', title: 'MAGCUBIC Projector HY300 PRO 8K Android 14', price: 50, hash };
const twin = { ...base, id: '2', price: 48 };

test('same photo and matching specs is the same item', () => {
  assert.equal(isSameItem(base, twin), true);
});

test('a different photo, model, capacity or an accessory price is not', () => {
  assert.equal(isSameItem(base, { ...twin, hash: '01'.repeat(32) }), false);
  assert.equal(isSameItem(base, { ...twin, title: 'MAGCUBIC Projector HY320 PRO 8K Android 14' }), false);
  assert.equal(isSameItem(base, { ...twin, price: 9 }), false);
  assert.equal(isSameItem(base, base), false);
  assert.equal(specsAgree('Power Bank 20000mAh', 'Power Bank 10000mAh'), false);
  assert.equal(specsAgree('Cable clips 20Pcs', 'Cable clips 10 pcs'), false);
});

test('difference hash sees a mirrored gradient as different', () => {
  const px = (flip: boolean) => {
    const d = new Uint8Array(90 * 80 * 4);
    for (let i = 0; i < 90 * 80; i++) d.fill(flip ? 255 - (i % 90) * 2 : (i % 90) * 2, i * 4, i * 4 + 3);
    return differenceHash(d, 90, 80);
  };
  assert.equal(hashDistance(px(false), px(false)), 0);
  assert.equal(hashDistance(px(false), px(true)), 64);
});

test('only AliExpress image hosts are fetched', async () => {
  const boom = (() => { throw new Error('fetched'); }) as unknown as typeof fetch;
  assert.equal(await imageHash('https://evil.example/x.jpg', boom), null);
  assert.equal(await imageHash('http://ae01.alicdn.com/x.jpg', boom), null);
  assert.ok(duplicateQueries('Smart Plug for Home with WiFi').length > 0);
});

test('asks the image CDN for JPEG, since it defaults to WebP', async () => {
  let accept = '';
  const spy = (async (_: string, init: any) => { accept = init.headers.accept; return new Response(null, { status: 404 }); }) as unknown as typeof fetch;
  await imageHash('https://ae01.alicdn.com/x.jpg', spy);
  assert.equal(accept, 'image/jpeg');
});
