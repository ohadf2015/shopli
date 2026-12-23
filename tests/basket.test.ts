import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { basketHref, buyableItems, basketTotal, nextStep, sameCurrency, BASKET_COPY } from '../lib/basket';
import { goProductId, goTarget } from '../lib/out-link';

const SCLICK = 'https://s.click.aliexpress.com/e/_oABC123';
const ID = '1005007375606408';

test('a saved promotion link is used only when the item has no product id', () => {
  assert.equal(basketHref({ id: ID, affiliateLink: SCLICK }), `/api/go?id=${ID}`);
  const href = basketHref({ id: 'saved-1', affiliateLink: SCLICK })!;
  const u = new URL(href, 'https://www.tryshopli.com').searchParams.get('u');
  assert.equal(goTarget(u), SCLICK);
});

test('an item goes out by id whatever link was saved with it', () => {
  for (const link of [null, '', `https://www.aliexpress.com/item/${ID}.html`]) {
    assert.equal(basketHref({ id: ID, affiliateLink: link }), `/api/go?id=${ID}`);
  }
  assert.equal(basketHref({ id: 'demo-1', affiliateLink: null }), null);
});

test('go accepts only an AliExpress product id', () => {
  assert.equal(goProductId(ID), ID);
  for (const bad of ['', '123', 'abc', '1005007375606408x', '../1005007375606408', undefined]) {
    assert.equal(goProductId(bad as string | undefined), null, String(bad));
  }
});

test('the total sums items in the page currency and leaves out the rest', () => {
  const items = [
    { id: '1', title: 'a', price: 10.1, currency: 'ILS' },
    { id: '2', title: 'b', price: 20.2 },
    { id: '3', title: 'c', price: 5, currency: 'EUR' },
    { id: '4', title: 'd', price: NaN, currency: 'ILS' },
  ];
  const priced = sameCurrency(items, 'ILS');
  assert.deepEqual(priced.map((i) => i.id), ['1', '2', '4']);
  assert.equal(basketTotal(priced), 30.3);
});

test('steps go through items in order and end when every item is open', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(nextStep(items, new Set()), 0);
  assert.equal(nextStep(items, new Set(['a'])), 1);
  assert.equal(nextStep(items, new Set(['b'])), 0);
  assert.equal(nextStep(items, new Set(['a', 'b', 'c'])), -1);
});

test('only items the basket can open count as steps', () => {
  const items = [
    { id: ID, title: 'x', price: 1, affiliateLink: SCLICK },
    { id: 'demo', title: 'y', price: 1, affiliateLink: 'https://example.com' },
  ];
  assert.deepEqual(buyableItems(items).map((i) => i.id), [ID]);
});

test('every language has the basket copy and promises nothing the flow does not do', () => {
  for (const [lang, t] of Object.entries(BASKET_COPY)) {
    for (const s of [t.heading, t.how, t.open(1, 3), t.done(3), t.total(2, '₪10'), t.mixed(1), t.buyOne, t.opened, t.restart]) {
      assert.ok(s && !/→|·|guarant/i.test(s), `${lang}: ${s}`);
    }
  }
});

test('the basket sits above the wishlist grid', () => {
  const src = readFileSync(join(process.cwd(), 'pages/[region]/wishlist.tsx'), 'utf8');
  assert.ok(src.indexOf('<WishlistBasket') > 0);
  assert.ok(src.indexOf('<WishlistBasket') < src.indexOf('Product grid'));
});
