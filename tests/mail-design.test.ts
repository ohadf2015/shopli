import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMessage, confirmMail, MailEnv, Recipient } from '../lib/mail';
import { FOOTER_SLOT } from '../lib/mail-layout';
import { buildDigestEmail, pdpUrl } from '../lib/price-watch';
import { alertBelow } from '../lib/price-drop-rule';
import { MAIL_COPY } from '../lib/mail-copy';

const ENV: MailEnv = { RESEND_API_KEY: 'k', RESEND_FROM_EMAIL: 'Shopli <hello@tryshopli.com>', CRON_SECRET: 's' };
const TO: Recipient = { id: 7, email: 'a@example.com', region: 'eu', consent_at: '2026-12-21T08:00:00Z' };

test('the price alert confirm email shows the item and the price the alert fires below', () => {
  const m = confirmMail(TO, 's', { title: 'Deep wave wig', price: 37.79, imageUrl: 'https://img.example/w.jpg' });
  assert.ok(m.html.includes('Deep wave wig'));
  assert.ok(m.html.includes(`€${alertBelow(37.79).toFixed(2)}`));
  assert.ok(m.html.includes('src="https://img.example/w.jpg"'));
  assert.ok(m.html.includes(MAIL_COPY.en.confirmAlertButton));
  assert.ok(m.text.includes('/api/newsletter/confirm?t='));
});

test('without an item the confirm email keeps the plain ask, in the same design', () => {
  const m = confirmMail(TO, 's');
  assert.ok(m.html.includes(MAIL_COPY.en.confirmButton));
  assert.ok(m.html.includes(FOOTER_SLOT));
  assert.ok(!m.html.includes('{price}'));
});

test('the unsubscribe footer goes inside the designed page, once', () => {
  const msg = buildMessage({ to: TO, kind: 'confirm', ...confirmMail(TO, 's') }, ENV);
  assert.ok(!msg.html.includes(FOOTER_SLOT));
  assert.equal(msg.html.split(MAIL_COPY.en.footerUnsubscribe).length, 2);
  assert.ok(msg.html.indexOf(MAIL_COPY.en.footerUnsubscribe) < msg.html.lastIndexOf('</table>'));
});

test('the price-drop email shows photo, both prices with the region symbol, and the drop', () => {
  const items = [{ productId: '1005012308444855', title: 'Deep wave wig', baselinePrice: 37.79, lastPrice: 33.49, currency: 'EUR', url: pdpUrl('eu', '1005012308444855'), imageUrl: 'https://img.example/w.jpg' }];
  const d = buildDigestEmail('eu', items);
  assert.equal(d.subject, 'A saved item is 11% cheaper');
  assert.ok(d.html.includes('€33.49') && d.html.includes('€37.79'));
  assert.ok(d.html.includes('11% less'));
  assert.ok(d.html.includes('src="https://img.example/w.jpg"'));
  assert.ok(d.html.includes(FOOTER_SLOT));
  assert.ok(d.text.includes('€37.79') && d.text.includes(items[0].url));
  const noPhoto = buildDigestEmail('eu', [{ ...items[0], imageUrl: 'http://img.example/w.jpg' }]);
  assert.ok(!noPhoto.html.includes('<img'), 'only https photos are shown');
});

test('Hebrew emails run right to left, with prices kept left to right', () => {
  const d = buildDigestEmail('il', [{ productId: '1005012308444855', title: 'פאה', baselinePrice: 120, lastPrice: 100, currency: 'ILS', url: pdpUrl('il', '1005012308444855') }]);
  assert.ok(d.html.includes('dir="rtl"'));
  assert.ok(d.html.includes('<span dir="ltr" style="unicode-bidi:isolate">₪100.00</span>'));
  assert.ok(d.subject.includes('17%'));
});

test('every language has the new email copy', () => {
  for (const [lang, c] of Object.entries(MAIL_COPY)) {
    assert.ok(c.confirmAlertItem.includes('{price}'), lang);
    assert.ok(c.digestWas.includes('{price}'), lang);
    assert.ok(c.digestLess(11).includes('11'), lang);
    assert.ok(c.digestHeading(1, 11).includes('11'), lang);
    assert.ok(c.digestSubject(1, 11).includes('11'), lang);
  }
});
