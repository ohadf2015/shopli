import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hideCollectionFromGoogle, hideProductFromGoogle } from '../lib/index-policy';
import { getSeoHead } from '../lib/seo';

const inAll = ['il', 'us', 'uk', 'eu', 'de', 'fr', 'es', 'it', 'ru'].map((region) => ({ region, readings: 20 }));

test('Google gets a product once per text language', () => {
  assert.deepEqual(inAll.filter((r) => !hideProductFromGoogle(r.region, r.readings, inAll)).map((r) => r.region), ['il', 'us']);
});

test('the region with the most readings wins over the fixed order', () => {
  const rows = [{ region: 'us', readings: 6 }, { region: 'de', readings: 25 }];
  assert.equal(hideProductFromGoogle('us', 6, rows), true);
  assert.equal(hideProductFromGoogle('de', 25, rows), false);
});

test('too few readings hides a product; a failed lookup never does', () => {
  assert.equal(hideProductFromGoogle('us', 1, [{ region: 'us', readings: 1 }]), true);
  assert.equal(hideProductFromGoogle('us', 0, []), true);
  assert.equal(hideProductFromGoogle('us', 0, undefined), false);
});

test('a collection needs a guide in the language of its region', () => {
  assert.equal(hideCollectionFromGoogle(null, 'en'), true);
  assert.equal(hideCollectionFromGoogle({ h1: { en: 'Home gym' } }, 'en'), false);
  assert.equal(hideCollectionFromGoogle({ h1: { en: 'Home gym' } }, 'ru'), true);
});

test('hiding from Google leaves the rule for every other crawler open', () => {
  const tags = (hideFromGoogle: boolean) =>
    getSeoHead({ region: 'us', hideFromGoogle }).meta.filter((m) => m.name === 'robots' || m.name === 'googlebot').map((m) => `${m.name}=${m.content}`);
  assert.deepEqual(tags(true), ['robots=max-image-preview:large', 'googlebot=noindex, follow']);
  assert.deepEqual(tags(false), ['robots=max-image-preview:large']);
});

test('search results, collections and products pass the flag to the head', () => {
  for (const f of ['search', 'collection/[collection]', 'product/[id]']) assert.match(readFileSync(`pages/[region]/${f}.tsx`, 'utf8'), /^\s+hideFromGoogle/m);
});
