import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OgBrand, OgPrice } from '../components/OgBrand';
import { hebrewLines, visualOrder } from '../lib/og-rtl';
import { ogFooter } from '../lib/og-footer';
import { REGIONS } from '../lib/regions';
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
  for (const f of ['product.tsx', '[slug].tsx']) {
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
        [productCard, 'product?title=Desk+lamp&price=5&originalPrice=9&discount=44%25&currencySymbol=%E2%82%AA'],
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
