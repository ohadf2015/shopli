import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PRICE_PAGE_CACHE } from '../lib/cache';

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

test('price pages share one short stale window', () => {
  assert.match(PRICE_PAGE_CACHE, /s-maxage=600, stale-while-revalidate=1800/);
});

test('no page that prices products keeps a long stale window of its own', () => {
  const bad = walk('pages')
    .filter((f) => /\.tsx?$/.test(f))
    .filter((f) => /withProductPageOffers|offersChecked/.test(readFileSync(f, 'utf8')))
    .filter((f) => /stale-while-revalidate=(21600|86400)/.test(readFileSync(f, 'utf8')) && !/blog/.test(f));
  assert.deepEqual(bad, []);
});
