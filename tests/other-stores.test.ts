import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFeedReader, parsePrice, rowToOffer, headerMap, type FeedOffer } from '../lib/store-feed';
import { pickMatch, titleTokens, matchScore } from '../lib/store-match';
import { configuredFeeds, storeFeedUrl, storesIn, isStoreId } from '../lib/stores';
import { cheaperPct, storeLineCopy, storeName } from '../lib/store-copy';
import { goOfferId, storeBuyHref } from '../lib/out-link';

function readAll(text: string, chunk = 7): { offers: FeedOffer[]; rows: number } {
  const offers: FeedOffer[] = [];
  const r = createFeedReader((o) => {
    offers.push(o);
  });
  for (let i = 0; i < text.length; i += chunk) r.push(text.slice(i, i + chunk));
  const { rows } = r.end();
  return { offers, rows };
}

const AWIN = [
  'aw_product_id,product_name,aw_deep_link,search_price,currency,merchant_image_url,merchant_category,in_stock',
  '111,"Heated Vest, USB, 3 Heat Levels",https://www.awin1.com/pclick.php?p=111&a=1&m=15920,24.99,USD,https://img.example/1.jpg,Women > Coats,1',
  '222,"Puffer ""Cropped"" Vest",https://www.awin1.com/pclick.php?p=222&a=1&m=15920,29.00,USD,,Women > Coats,0',
  '333,No link,,9.99,USD,,,1',
  '444,"Two line',
  'title",https://www.awin1.com/pclick.php?p=444,12.50,USD,,,yes',
].join('\r\n');

test('Awin CSV: quoted cells, doubled quotes, line breaks in quotes, any chunk size', () => {
  for (const chunk of [1, 3, 7, 64, 10_000]) {
    const { offers, rows } = readAll(AWIN, chunk);
    assert.equal(rows, 4, `chunk ${chunk}`);
    assert.deepEqual(offers.map((o) => o.offerId), ['111', '444'], `chunk ${chunk}`);
    assert.equal(offers[0].title, 'Heated Vest, USB, 3 Heat Levels');
    assert.equal(offers[0].price, 24.99);
    assert.equal(offers[0].url, 'https://www.awin1.com/pclick.php?p=111&a=1&m=15920');
    assert.equal(offers[1].title, 'Two line title');
  }
});

test('out-of-stock rows, rows without an https link and rows without a price are dropped', () => {
  const map = headerMap(['name', 'url', 'price', 'currencyId', 'available']);
  assert.equal(rowToOffer(['A vest', 'http://x.example/a', '10', 'EUR', 'true'], map), null);
  assert.equal(rowToOffer(['A vest', 'https://x.example/a', '0', 'EUR', 'true'], map), null);
  assert.equal(rowToOffer(['A vest', 'https://x.example/a', '10', 'EUR', 'false'], map), null);
  assert.equal(rowToOffer(['A vest', 'https://x.example/a', '10', '', 'true'], map), null);
  const ok = rowToOffer(['A vest', 'https://x.example/a', '10,50', 'eur', 'true'], map);
  assert.equal(ok?.price, 10.5);
  assert.equal(ok?.currency, 'EUR');
});

test('Admitad-style tab-separated feed with a byte-order mark', () => {
  const text = '﻿id\tname\turl\tprice\tcurrencyId\tpicture\n9\tHeated gilet\thttps://ad.admitad.com/g/abc/?ulp=x\t89.90\tILS\thttps://img.example/9.jpg\n';
  const { offers } = readAll(text, 5);
  assert.equal(offers.length, 1);
  assert.equal(offers[0].currency, 'ILS');
  assert.equal(offers[0].imageUrl, 'https://img.example/9.jpg');
});

test('the reader stops when told to', () => {
  const lines = ['id,name,url,price,currency'];
  for (let i = 0; i < 50; i++) lines.push(`${i},Item number ${i},https://x.example/${i},5,USD`);
  let n = 0;
  const r = createFeedReader(() => ++n < 10);
  r.push(lines.join('\n'));
  r.end();
  assert.equal(n, 10);
  assert.equal(r.stopped, true);
});

test('prices in either decimal style', () => {
  assert.equal(parsePrice('12.99'), 12.99);
  assert.equal(parsePrice('12,99 EUR'), 12.99);
  assert.equal(parsePrice('1.299,50'), 1299.5);
  assert.equal(parsePrice('1,299.50'), 1299.5);
  assert.ok(Number.isNaN(parsePrice('')));
});

test('a similar offer is picked only when words and price line up', () => {
  const source = { title: 'USB Heated Vest Men Women 9 Heating Zones Winter Jacket', price: 18.4, currency: 'USD' };
  const cands = [
    { offerId: 'a', title: 'Heated Vest USB Winter Jacket 9 Zones', price: 24.99, currency: 'USD' },
    { offerId: 'b', title: 'Heated Vest USB Winter Jacket', price: 90, currency: 'USD' },
    { offerId: 'c', title: 'Floral Midi Dress', price: 19, currency: 'USD' },
    { offerId: 'd', title: 'Heated Vest USB Winter Jacket 9 Zones', price: 20, currency: 'EUR' },
  ];
  const m = pickMatch(source, cands);
  assert.equal(m?.offerId, 'a');
  assert.equal(pickMatch(source, cands.slice(1)), null);
  assert.equal(pickMatch({ ...source, title: 'Vest' }, cands), null);
});

test('title words skip filler and plurals', () => {
  assert.deepEqual(titleTokens('2PCS New Fashion Heated Vests for Women 2026'), ['heated', 'vest']);
  assert.ok(matchScore(['heated', 'vest'], ['heated', 'vest', 'usb']) > matchScore(['heated', 'vest'], ['vest', 'dress', 'floral']));
});

test('a store is off until its feed is set for that region', () => {
  const env = { SHEIN_FEED_URL_US: 'https://productdata.awin.com/datafeed/x.csv.gz', SHEIN_FEED_URL_IL: 'http://insecure.example/f.csv', SHEIN_FEED_URL_UK: 'not a url' };
  assert.equal(storeFeedUrl('shein', 'us', env), 'https://productdata.awin.com/datafeed/x.csv.gz');
  assert.equal(storeFeedUrl('shein', 'il', env), null);
  assert.equal(storeFeedUrl('shein', 'uk', env), null);
  assert.deepEqual(storesIn('us', env), ['shein']);
  assert.deepEqual(storesIn('fr', env), []);
  assert.deepEqual(configuredFeeds(env).map((f) => f.region), ['us']);
  assert.equal(isStoreId('shein'), true);
  assert.equal(isStoreId('amazon'), false);
});

test('buy links carry only the store, the offer id and the region', () => {
  const href = storeBuyHref('shein', '111', 'us');
  const q = new URL(href, 'https://www.tryshopli.com').searchParams;
  assert.equal(q.get('store'), 'shein');
  assert.equal(goOfferId(q.get('oid')), '111');
  assert.equal(goOfferId('https://evil.example/?a=1'), null);
  assert.equal(goOfferId('x'.repeat(201)), null);
});

test('the line copy exists in every region language and says "cheaper" only when it is', () => {
  for (const lang of ['en', 'he', 'fr', 'de', 'es', 'it', 'ru']) {
    const c = storeLineCopy(lang);
    assert.ok(c.similar(storeName('shein', lang)).length > 5, lang);
    assert.ok(c.readOn('X', '11 Dec').includes('11 Dec'), lang);
  }
  assert.equal(storeName('shein', 'he'), 'שיין');
  assert.equal(cheaperPct(9, 10), 10);
  assert.equal(cheaperPct(9.9, 10), null);
  assert.equal(cheaperPct(12, 10), null);
});
