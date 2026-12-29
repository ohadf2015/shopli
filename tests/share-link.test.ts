import test from 'node:test';
import assert from 'node:assert/strict';
import { chatFor, chatShareUrl, shareLink } from '../lib/share-link';
import { trafficSource } from '../lib/analytics';
import { stripTrackingParams } from '../lib/tracking-params';

const PAGE = 'https://www.tryshopli.com/il/product/1005007169798612';

test('a shared link says which channel it went through', () => {
  assert.equal(shareLink(PAGE, 'whatsapp'), `${PAGE}?utm_source=whatsapp&utm_medium=share`);
  assert.equal(shareLink(PAGE, 'native'), `${PAGE}?utm_source=share&utm_medium=share`);
  assert.equal(shareLink(`${PAGE}?a=1`, 'copy'), `${PAGE}?a=1&utm_source=share&utm_medium=share`);
});

test('the marks are removed before the page is looked up, so shared visits hit the page cache', () => {
  const url = new URL(shareLink(PAGE, 'telegram'));
  assert.equal(stripTrackingParams(url), true);
  assert.equal(url.toString(), PAGE);
});

test('visits from shares are counted as such', () => {
  assert.equal(trafficSource({ utm_source: 'whatsapp', utm_medium: 'share' }), 'whatsapp');
  assert.equal(trafficSource({ utm_source: 'share', utm_medium: 'share' }), 'share');
});

test('the chat message holds the title and the whole marked link', () => {
  const wa = new URL(chatShareUrl('whatsapp', 'אפוד מחמם', PAGE));
  assert.equal(wa.searchParams.get('text'), `אפוד מחמם\n\n${shareLink(PAGE, 'whatsapp')}`);
  const tg = new URL(chatShareUrl('telegram', 'Жилет', PAGE));
  assert.equal(tg.searchParams.get('url'), shareLink(PAGE, 'telegram'));
  assert.equal(tg.searchParams.get('text'), 'Жилет');
  assert.equal(chatFor('ru'), 'telegram');
  assert.equal(chatFor('he'), 'whatsapp');
});
