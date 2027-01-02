import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OgBrand, OgPrice } from '../components/OgBrand';
import { hebrewLines, ogReadable, visualOrder } from '../lib/og-rtl';
import { ogFooter } from '../lib/og-footer';
import { REGIONS } from '../lib/regions';
import { getProductOgImage } from '../lib/seo';
import { NextRequest } from 'next/server';
import productCard from '../pages/api/og/product';
import collectionCard from '../pages/api/og/[slug]';

test('a card’s footer is in the page’s language, names Shopli and has no arrow', () => {
  const seen = new Set<string>();
  for (const lang of new Set(Object.values(REGIONS).map((r) => r.lang))) {
    for (const kind of ['product', 'alternative', 'collection'] as const) {
      const text = ogFooter(kind, lang);
      assert.match(text, lang === 'he' ? /בשופלי/ : /Shopli/);
      assert.doesNotMatch(text, /[←→↗]/);
      seen.add(text);
    }
  }
  assert.equal(seen.size, 21);
});

test('a card address without a language, or with an unknown one, stays in English', () => {
  for (const lang of [undefined, null, '', 'xx', 'constructor']) assert.equal(ogFooter('product', lang), 'Price history on Shopli');
});

test('every drawn card carries the bag mark next to "Shopli"', () => {
  assert.match(renderToStaticMarkup(createElement(OgBrand, { size: 40, fontSize: 22, gap: 12 })), /M50 67h80l-11 68H61L50 67z.*>Shopli</);
  for (const f of ['product.tsx', 'drop.tsx', '[slug].tsx']) {
    const src = readFileSync(`pages/api/og/${f}`, 'utf8');
    assert.match(src, /<OgBrand /, f);
    assert.doesNotMatch(src, /^\s*(S|shopli)\s*$/m, f);
  }
});

test('Hebrew is handed to the card in drawing order, line by line, with Latin words and numbers intact', () => {
  const back = (s: string) => [...s].reverse().join('');
  assert.equal(visualOrder('בובת טופו'), back('בובת טופו'));
  assert.equal(visualOrder('שקע חכם Tuya WiFi/Zigbee 16A לבית'), `${back(' לבית')}Tuya WiFi/Zigbee 16A${back('שקע חכם ')}`);
  assert.equal(visualOrder('מנורה (לבנה)'), `(${back('לבנה')}) ${back('מנורה')}`);
  assert.equal(visualOrder('הנחה 28% היום'), `${back(' היום')}28%${back('הנחה ')}`);
  assert.deepEqual(hebrewLines('לוח שנה אדוונט כופתאות', 12), [back('לוח שנה'), back('אדוונט'), back('כופתאות')]);
});

test('the shekel sign is drawn, other currencies are text', () => {
  const price = (symbol: string) => renderToStaticMarkup(createElement(OgPrice, { symbol, amount: '8.29', size: 42, color: '#000' }));
  assert.match(price('₪'), /<svg.*<span>8\.29<\/span>/);
  assert.doesNotMatch(price('₪'), /₪/);
  assert.equal(price('€'), '<span>€8.29</span>');
});

test('both card routes draw a picture in Hebrew and in left-to-right languages', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
  try {
    for (const lang of ['', '&lang=he', '&lang=de']) {
      for (const [handler, path] of [
        [productCard, 'product?title=Desk+lamp&price=5&was=9&drop=44&currencySymbol=%E2%82%AA'],
        [collectionCard, 'desk?title=Desk+lamps'],
      ] as const) {
        const res = await handler(new NextRequest(`https://example.com/api/og/${path}${lang}`));
        const png = Buffer.from(await res.arrayBuffer());
        assert.equal(png.subarray(1, 4).toString(), 'PNG', path + lang);
      }
    }
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('only a verified drop puts a crossed-out price and a percent on the product card', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
  const card = async (query: string) =>
    Buffer.from(await (await productCard(new NextRequest(`https://example.com/api/og/product?title=Desk+lamp&price=8.29&currencySymbol=%24${query}`))).arrayBuffer());
  try {
    const plain = await card('');
    for (const old of ['&originalPrice=29.49&discount=72%25', '&originalPrice=29.49', '&discount=72%25', '&was=29.49', '&drop=72', '&was=5&drop=72']) {
      assert.ok(plain.equals(await card(old)), old);
    }
    assert.ok(!plain.equals(await card('&was=10.40&drop=20')));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('the product page hands the card its verified drop and nothing else', () => {
  const url = (drop: { wasPrice: number; pct: number } | null) => new URL(getProductOgImage({ title: 'Lamp', price: 8.29, drop })).searchParams;
  assert.deepEqual([url({ wasPrice: 10.4, pct: 20 }).get('was'), url({ wasPrice: 10.4, pct: 20 }).get('drop')], ['10.40', '20']);
  assert.deepEqual([...url(null).keys()], ['title', 'price']);
});

test('temperatures and shekels in card titles are drawn without missing symbols', async () => {
  assert.equal(ogReadable('Heater 20℃ 68℉', false), 'Heater 20°C 68°F');
  assert.equal(ogReadable('Lamps under ₪1,000.50', false), 'Lamps under NIS 1,000.50');
  assert.equal(ogReadable('מנורות עד ₪50', true), 'מנורות עד 50 שקל');
  assert.equal(ogReadable('50 ₪ או ₪60', true), '50 שקל או 60 שקל');
  assert.equal(ogReadable('Lamps under ₪ 50', false), 'Lamps under NIS 50');
  assert.equal(ogReadable('מנורות עד ₪ 50', true), 'מנורות עד 50 שקל');
  assert.equal(ogReadable('Desk lamp', false), 'Desk lamp');
  assert.equal(visualOrder(ogReadable('עד 20℃', true)), '20°C ' + [...'עד'].reverse().join(''));
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
  try {
    for (const [handler, path, cases] of [
      [productCard, 'product', [
        ['en', 'Heater 20℃', 'Heater 20°C'],
        ['he', 'מנורה עד ₪50', 'מנורה עד 50 שקל'],
        ['en', 'A'.repeat(70) + ' 20℃', 'A'.repeat(70) + ' 20°C'],
      ]],
      [collectionCard, 'desk', [
        ['en', 'Heater 20℃ for ₪50', 'Heater 20°C for NIS 50'],
        ['he', 'מנורה עד ₪50', 'מנורה עד 50 שקל'],
      ]],
    ] as const) {
      for (const [lang, title, expected] of cases) {
        const card = async (t: string) => Buffer.from(await (await handler(new NextRequest(
          'https://example.com/api/og/' + path + '?title=' + encodeURIComponent(t) + '&lang=' + lang
        ))).arrayBuffer());
        assert.ok((await card(title)).equals(await card(expected)), path + ' ' + title);
      }
    }
  } finally {
    globalThis.fetch = realFetch;
  }
});
