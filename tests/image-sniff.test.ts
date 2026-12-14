import test from 'node:test';
import assert from 'node:assert/strict';
import { sniffImageType } from '../lib/image-sniff';

test('only real JPEG and PNG bytes reach the card renderer', () => {
  assert.equal(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0])), 'image/jpeg');
  assert.equal(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])), 'image/png');
  const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ');
  assert.equal(sniffImageType(webp), null);
});
