import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathInRegion, regionForVisitor, suggestedRegion, REGION_HINT } from '../lib/visitor-region';
import { REGIONS } from '../lib/regions';

test('time zone and language pick the region priced in the visitor’s currency', () => {
  assert.equal(regionForVisitor('Asia/Jerusalem', 'he-IL'), 'il');
  assert.equal(regionForVisitor('Asia/Jerusalem', 'ru-RU'), 'ru');
  assert.equal(regionForVisitor('Europe/London', 'en-GB'), 'uk');
  assert.equal(regionForVisitor('America/Chicago', 'en-US'), 'us');
  assert.equal(regionForVisitor('America/Indiana/Indianapolis', 'en-US'), 'us');
  assert.equal(regionForVisitor('Europe/Budapest', 'hu-HU'), 'eu');
  assert.equal(regionForVisitor('Europe/Paris', 'fr-FR'), 'fr');
  assert.equal(regionForVisitor('Europe/Brussels', 'fr-BE'), 'fr');
  assert.equal(regionForVisitor('Europe/Berlin', 'en-US'), 'eu');
  assert.equal(regionForVisitor('America/Mexico_City', 'es-MX'), null);
  assert.equal(regionForVisitor('Asia/Seoul', 'ko-KR'), null);
  assert.equal(regionForVisitor(undefined, undefined), null);
});

test('a hint shows only when the page is in another currency', () => {
  // The ChatGPT case: European readers on the UK copy in pounds.
  assert.equal(suggestedRegion('uk', 'Europe/Budapest', 'hu'), 'eu');
  // Israelis on a euro page get shekels and the customs line.
  assert.equal(suggestedRegion('de', 'Asia/Jerusalem', 'he'), 'il');
  // Same currency, other language: no hint, the reader chose that page.
  assert.equal(suggestedRegion('eu', 'Europe/Paris', 'fr'), null);
  assert.equal(suggestedRegion('ru', 'Asia/Jerusalem', 'he'), null);
  assert.equal(suggestedRegion('uk', 'Europe/London', 'en'), null);
  assert.equal(suggestedRegion('uk', 'Asia/Seoul', 'ko'), null);
});

test('the link keeps the page and swaps only the region', () => {
  assert.equal(pathInRegion('/uk/product/1005012466633371', 'eu'), '/eu/product/1005012466633371');
  assert.equal(pathInRegion('/de', 'il'), '/il');
  assert.equal(pathInRegion('/landed', 'eu'), null);
  assert.equal(pathInRegion('/xx/product/1', 'eu'), null);
});

test('every region has its hint line', () => {
  for (const code of Object.keys(REGIONS)) assert.ok(REGION_HINT[code], code);
});
