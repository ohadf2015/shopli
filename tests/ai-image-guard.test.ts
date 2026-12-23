import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** The guard is an ES module the social scripts import, so it is run the way they run it. */
const check = (url: string) =>
  spawnSync(process.execPath, ['--input-type=module', '-e', "import { assertAiImageAllowed } from './social/ai-image-guard.mjs'; assertAiImageAllowed(process.argv[1]);", url], { encoding: 'utf8' });

test('AliExpress photos are refused as AI input, however they are addressed', () => {
  for (const url of [
    'https://ae01.alicdn.com/kf/S1.jpg',
    '//ae-pic-a1.aliexpress-media.com/kf/S1.jpg',
    'https://www.aliexpress.com/item/1.jpg',
    'https://www.tryshopli.com/_next/image?url=https%3A%2F%2Fae01.alicdn.com%2Fkf%2FS1.jpg&w=640',
    'photo.jpg',
  ]) {
    const r = check(url);
    assert.notEqual(r.status, 0, url);
    assert.match(r.stderr, /AI image refused/, url);
  }
});

test('a photo from somewhere else is allowed', () => {
  const r = check('https://www.tryshopli.com/og-default.png');
  assert.equal(r.status, 0, r.stderr);
});

test('the trend video checks the photo before it downloads, pays for or renders anything', () => {
  const src = readFileSync('social/trend-video.mjs', 'utf8');
  const guard = src.indexOf('assertAiImageAllowed(top.imageUrl)');
  assert.ok(guard > 0);
  assert.ok(src.indexOf('fetch(top.imageUrl') === -1 || src.indexOf('fetch(top.imageUrl') > guard);
  assert.ok(src.indexOf("'seedance_2_0'") > guard);
  assert.doesNotMatch(readFileSync('social/make.mjs', 'utf8'), /higgsfield|seedance|image-to-video/i);
});
