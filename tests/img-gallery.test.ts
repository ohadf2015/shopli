import test from 'node:test';
import assert from 'node:assert/strict';
import { galleryPhotos } from '../lib/img';

test('the main photo comes first and no photo shows twice, whatever its host or size', () => {
  const main = 'https://ae-pic-a1.aliexpress-media.com/kf/S1.jpg';
  const all = ['https://ae01.alicdn.com/kf/S1.jpg_640x640.jpg', 'https://ae-pic-a1.aliexpress-media.com/kf/S2.jpg', ''];
  assert.deepEqual(galleryPhotos(main, all), [main, all[1]]);
  assert.deepEqual(galleryPhotos('', []), []);
});
