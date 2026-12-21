import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateSync } from 'node:zlib';
import { decodePng } from '../lib/png';
import { differenceHash, imageHash } from '../lib/duplicates';

const chunk = (type: string, body: Buffer) => {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  body.copy(out, 8);
  out.writeUInt32BE((crc32 as (b: Buffer) => number)(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
};
const png = (w: number, h: number, kind: number, lines: number[][], extra: Buffer[] = []) => {
  const head = Buffer.from([0, 0, 0, w, 0, 0, 0, h, 8, kind, 0, 0, 0]);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), ...extra, chunk('IDAT', deflateSync(Buffer.from(lines.flat()))), chunk('IEND', Buffer.alloc(0))]);
};
const rgb = (d: Uint8Array) => Array.from({ length: d.length / 4 }, (_, i) => [...d.slice(i * 4, i * 4 + 3)]);

test('every row filter gives back the same picture', () => {
  const want = [[10, 20, 30], [40, 50, 60]];
  const second: Record<number, number[]> = { 0: [10, 20, 30, 40, 50, 60], 1: [10, 20, 30, 30, 30, 30], 2: [0, 0, 0, 0, 0, 0], 3: [5, 10, 15, 15, 15, 15], 4: [0, 0, 0, 0, 0, 0] };
  for (const [filter, bytes] of Object.entries(second)) {
    const { data } = decodePng(png(2, 2, 2, [[0, 10, 20, 30, 40, 50, 60], [Number(filter), ...bytes]]));
    assert.deepEqual(rgb(data), [...want, ...want], `filter ${filter}`);
  }
});

test('transparent parts read as white, and a palette is looked up', () => {
  assert.deepEqual(rgb(decodePng(png(2, 1, 6, [[0, 9, 9, 9, 0, 1, 2, 3, 255]])).data), [[255, 255, 255], [1, 2, 3]]);
  assert.deepEqual(rgb(decodePng(png(2, 1, 3, [[0, 1, 0]], [chunk('PLTE', Buffer.from([1, 2, 3, 4, 5, 6]))])).data), [[4, 5, 6], [1, 2, 3]]);
});

test('a broken or unusual file throws, and the photo then has no fingerprint', async () => {
  assert.throws(() => decodePng(Buffer.from('nope')));
  assert.throws(() => decodePng(png(2, 1, 2, [[0, 1]])));
  const answer = (b: Buffer) => (async () => new Response(new Uint8Array(b))) as unknown as typeof fetch;
  const url = 'https://ae01.alicdn.com/kf/a.png';
  assert.equal(await imageHash(url, answer(png(2, 1, 2, [[0, 1]]))), null);
  const lines = Array.from({ length: 9 }, (_, y) => [0, ...Array.from({ length: 9 }, (_, x) => (x * y * 7) % 256)]);
  const good = png(9, 9, 0, lines);
  const img = decodePng(good);
  assert.equal(await imageHash(url, answer(good)), differenceHash(img.data, 9, 9));
});
