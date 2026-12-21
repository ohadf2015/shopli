import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertBelow, DROP_PCT, DROP_RATIO, parsePrice, priceOff, targetFits } from '../lib/price-drop-rule';
import { DROP_RATIO as WATCH_RATIO, isPriceDrop } from '../lib/price-watch';
import { MAIL_COPY } from '../lib/mail-copy';

test('the standard alert price is the edge of the drop rule', () => {
  assert.equal(WATCH_RATIO, DROP_RATIO);
  assert.equal(DROP_PCT, 10);
  for (const price of [38.9, 12.34, 100, 0.99, 7.77, 249.99]) {
    const below = alertBelow(price);
    const justUnder = Math.round(below * 100 - 1) / 100;
    assert.equal(isPriceDrop(price, justUnder), true, `${justUnder} is a drop from ${price}`);
    assert.equal(isPriceDrop(price, below), false, `${below} is not a drop from ${price}`);
  }
});

test('every language has the alert box, with today’s price in its warning', () => {
  for (const [lang, c] of Object.entries(MAIL_COPY)) {
    assert.equal(c.alert.tooHigh.split('{price}').length, 2, `${lang}: one {price}`);
    assert.equal(c.confirmAlertTarget.split('{price}').length, 2, `${lang}: confirm mail`);
    assert.match(c.alert.off(5), /5/, `${lang}: the percent`);
    for (const k of ['heading', 'body', 'target', 'button', 'label', 'link'] as const) assert.ok(c.alert[k].length > 1, `${lang}: ${k}`);
  }
});

test('a shortcut is always under the price, and a typed price takes a comma', () => {
  for (const price of [0.1, 0.99, 7.77, 38.9, 249.99]) for (const pct of [5, DROP_PCT]) assert.ok(targetFits(priceOff(price, pct), price), `${pct}% of ${price}`);
  assert.equal(priceOff(100, 5), 95);
  assert.equal(parsePrice('9,90'), 9.9);
  assert.equal(parsePrice(12), 12);
  assert.equal(parsePrice('1,299'), 1299);
  assert.equal(parsePrice('1.234,50'), 1234.5);
  assert.equal(targetFits(99, 100), true);
  assert.equal(targetFits(99.5, 100), false);
  for (const bad of ['', '0', '-3', 'abc', 'Infinity', null, {}, '1e5']) assert.equal(parsePrice(bad), null, String(bad));
});
