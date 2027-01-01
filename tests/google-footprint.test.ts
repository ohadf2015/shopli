import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOOGLE_MIN_ASKED, GOOGLE_MIN_ORDERS, GOOGLE_MIN_READINGS, hideCollectionFromGoogle, hideProductFromGoogle } from '../lib/index-policy';
import { getSeoHead, isEnglishCopy } from '../lib/seo';

const inAll = ['il', 'us', 'uk', 'eu', 'de', 'fr', 'es', 'it', 'ru'].map((region) => ({ region, readings: GOOGLE_MIN_READINGS }));
const shown = (rows: typeof inAll, asked = GOOGLE_MIN_ASKED, orders = 0) => rows.filter((r) => !hideProductFromGoogle(r.region, rows, asked, orders)).map((r) => r.region);

test('Google gets a product once per page language', () => {
  assert.deepEqual(shown(inAll), ['il', 'eu', 'de', 'fr', 'es', 'it', 'ru']);
});

test('more readings elsewhere never move a product to another region', () => {
  assert.deepEqual(shown([{ region: 'eu', readings: 30 }, { region: 'us', readings: 60 }]), ['eu']);
  assert.deepEqual(shown([{ region: 'eu', readings: 2 }, { region: 'us', readings: 60 }]), ['us']);
});

test('a short history or nobody asking hides a product; a failed lookup never does', () => {
  assert.deepEqual(shown([{ region: 'eu', readings: GOOGLE_MIN_READINGS - 1 }]), []);
  assert.deepEqual(shown(inAll, GOOGLE_MIN_ASKED - 1), []);
  assert.equal(hideProductFromGoogle('us', undefined, undefined, 0), false);
});

test('a best seller is shown before anyone asked for it here', () => {
  assert.deepEqual(shown([{ region: 'ru', readings: GOOGLE_MIN_READINGS }], 0, GOOGLE_MIN_ORDERS), ['ru']);
  assert.deepEqual(shown([{ region: 'ru', readings: GOOGLE_MIN_READINGS }], 0, GOOGLE_MIN_ORDERS - 1), []);
  assert.deepEqual(shown([{ region: 'ru', readings: GOOGLE_MIN_READINGS - 1 }], 0, GOOGLE_MIN_ORDERS), []);
});

test('the sitemap Google reads leaves out what it is told to skip; Bing and agents get the full list', () => {
  const src = readFileSync('pages/sitemap.xml.tsx', 'utf8');
  assert.match(src, /filter\(\(u\) => all \|\| !hiddenFromGoogle\(u\)\)/);
  for (const f of ['pages/api/cron/indexnow.ts', 'pages/sitemap.md.tsx']) assert.match(readFileSync(f, 'utf8'), /\/sitemap\.xml\?all=1`/, f);
});

test('US and UK copies are out of Google; their home, trend and product pages are not decided by this rule', () => {
  for (const p of ['/us/mood/gamer-den', '/uk/collections', '/uk/about']) assert.equal(isEnglishCopy(p), true, p);
  for (const p of ['/us', '/uk', '/eu/mood/gamer-den', '/us/trend/beanie', '/us/product/1', '/us/aliexpress-12-12-fake-discounts', '/deals']) assert.equal(isEnglishCopy(p), false, p);
  const tag = (region: 'us' | 'eu', hideFromGoogle?: boolean) => getSeoHead({ region, path: '/blog/x', hideFromGoogle }).meta.some((m) => m.name === 'googlebot');
  assert.deepEqual([tag('us'), tag('eu'), tag('us', false)], [true, false, false]);
});

test('a collection needs a guide in the language of its region', () => {
  assert.equal(hideCollectionFromGoogle(null, 'en'), true);
  assert.equal(hideCollectionFromGoogle({ h1: { en: 'Home gym' } }, 'en'), false);
  assert.equal(hideCollectionFromGoogle({ h1: { en: 'Home gym' } }, 'ru'), true);
});

test('hiding from Google leaves the rule for every other crawler open', () => {
  const tags = (hideFromGoogle: boolean) =>
    getSeoHead({ region: 'eu', hideFromGoogle }).meta.filter((m) => m.name === 'robots' || m.name === 'googlebot').map((m) => `${m.name}=${m.content}`);
  assert.deepEqual(tags(true), ['robots=max-image-preview:large', 'googlebot=noindex, follow']);
  assert.deepEqual(tags(false), ['robots=max-image-preview:large']);
});

test('search results, collections and products pass the flag to the head', () => {
  for (const f of ['search', 'collection/[collection]', 'product/[id]']) assert.match(readFileSync(`pages/[region]/${f}.tsx`, 'utf8'), /^\s+hideFromGoogle/m);
});
