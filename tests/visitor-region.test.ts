import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOME_PRICE_HINT, homePriceRegion, pathInRegion, PRICE_FOR, regionForVisitor, suggestedRegion, REGION_HINT, countryPriceLine, countryWithoutPage, isPricedCountry } from '../lib/visitor-region';
import { REGIONS } from '../lib/regions';
import { REGION_MAP } from '../lib/aliexpress';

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

test('a visitor in a euro country with its own page is offered that country’s price', () => {
  assert.equal(homePriceRegion('eu', 'Europe/Berlin'), 'de');
  assert.equal(homePriceRegion('eu', 'Atlantic/Canary'), 'es');
  assert.equal(homePriceRegion('de', 'Europe/Rome'), 'it');
  assert.equal(homePriceRegion('de', 'Europe/Paris'), 'fr');
  // Both pages already show the price for France.
  assert.equal(homePriceRegion('eu', 'Europe/Paris'), null);
  assert.equal(homePriceRegion('de', 'Europe/Berlin'), null);
  // No page holds the Austrian or Dutch price, so there is none to point to.
  assert.equal(homePriceRegion('eu', 'Europe/Vienna'), null);
  assert.equal(homePriceRegion('de', 'Europe/Amsterdam'), null);
  // Another currency is the other hint's job.
  assert.equal(homePriceRegion('uk', 'Europe/Berlin'), null);
});

test('every page names the country its price is asked for', () => {
  for (const [code, r] of Object.entries(REGIONS)) {
    assert.equal(r.defaultShipTo, REGION_MAP[code].shipToCountry, code);
    assert.ok(PRICE_FOR[code], code);
  }
  for (const text of Object.values(HOME_PRICE_HINT)) assert.equal(text!.split('{price}').length, 2);
});

test('visitors in priced countries without a page get their own price on euro pages only', () => {
  assert.equal(countryWithoutPage('eu', 'Europe/Amsterdam'), 'NL');
  assert.equal(countryWithoutPage('de', 'Europe/Warsaw'), 'PL');
  assert.equal(countryWithoutPage('eu', 'Atlantic/Azores'), 'PT');
  assert.equal(countryWithoutPage('uk', 'Europe/Brussels'), null);
  assert.equal(countryWithoutPage('eu', 'Europe/Vienna'), null);
  assert.equal(countryWithoutPage('eu', 'Europe/Berlin'), null);
  assert.equal(isPricedCountry('NL'), true);
  for (const bad of ['US', 'nl', '', ['NL'], undefined]) assert.equal(isPricedCountry(bad), false);
});

test('Belgians read the line in their own language, everyone else in the country’s', () => {
  assert.equal(countryPriceLine('BE', 'fr-BE').lang, 'fr');
  assert.equal(countryPriceLine('BE', 'nl-BE').lang, 'nl');
  assert.equal(countryPriceLine('BE', 'de-BE').lang, 'en');
  assert.equal(countryPriceLine('NL', 'en-US').lang, 'nl');
  for (const c of ['NL', 'PL', 'PT', 'BE'] as const) for (const l of ['en', 'nl', 'fr']) assert.equal(countryPriceLine(c, l).text.split('{price}').length, 2);
});
