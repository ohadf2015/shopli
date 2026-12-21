import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertBelow, DROP_PCT, DROP_RATIO } from '../lib/price-drop-rule';
import { DROP_RATIO as WATCH_RATIO, isPriceDrop } from '../lib/price-watch';
import { MAIL_COPY } from '../lib/mail-copy';

test('the alert box quotes the rule the alert mail uses', () => {
  assert.equal(WATCH_RATIO, DROP_RATIO);
  assert.equal(DROP_PCT, 10);
  for (const price of [38.9, 12.34, 100, 0.99, 7.77, 249.99]) {
    const below = alertBelow(price);
    const justUnder = Math.round(below * 100 - 1) / 100;
    assert.equal(isPriceDrop(price, justUnder), true, `${justUnder} is a drop from ${price}`);
    assert.equal(isPriceDrop(price, below), false, `${below} is not a drop from ${price}`);
  }
});

test('every language has the alert box, with the price and the percent in its sentence', () => {
  for (const [lang, c] of Object.entries(MAIL_COPY)) {
    const body = c.alert.body(DROP_PCT);
    assert.equal(body.split('{price}').length, 2, `${lang}: one {price}`);
    assert.match(body, /10/, `${lang}: the percent`);
    for (const k of ['heading', 'button', 'label', 'link'] as const) assert.ok(c.alert[k].length > 1, `${lang}: ${k}`);
  }
});
