import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LANDING_COPY, dutyFreeLine, type LandingLang } from '../lib/landing-copy';
import { leadAndRest } from '../lib/lead';
import { MOOD_BOARDS } from '../lib/moodboards';
import { popcornCopy } from '../lib/popcorn-copy';
import { faqJsonLd } from '../lib/seo';
import Fold, { FaqFolds } from '../components/Fold';
import PageHero from '../components/PageHero';
import ProductCard from '../components/ProductCard';

const LANGS: LandingLang[] = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'];
const money = (n: number) => `₪${n.toFixed(2)}`;

test('the short words exist in every site language', () => {
  for (const lang of LANGS) {
    const c = LANDING_COPY[lang];
    const texts = [c.commission, c.about, c.readMore, c.method, ...Object.values(c.stickers)];
    for (const [i, t] of texts.entries()) {
      assert.ok(t.trim(), `${lang} ${i}`);
      if (lang !== 'en') assert.ok(![LANDING_COPY.en.commission, LANDING_COPY.en.about, LANDING_COPY.en.readMore, LANDING_COPY.en.method].includes(t), `${lang} ${i} is English`);
    }
    assert.ok(c.method.includes('90') && c.method.includes('100'), `${lang}: the floor in lib/quality.ts`);
    for (const s of Object.values(c.stickers)) assert.ok(s.length <= 18, `${lang}: "${s}" is too long for a sticker`);
  }
});

test('a text splits after its first sentence and nowhere else', () => {
  assert.deepEqual(leadAndRest('Look for 2.5 mm or thicker rope, so it holds your weight. It lasts longer.'), ['Look for 2.5 mm or thicker rope, so it holds your weight.', 'It lasts longer.']);
  assert.deepEqual(leadAndRest('Eine Matte, z. B. aus Kork, hält viele Jahre lang durch. Sie rutscht nicht.')[0], 'Eine Matte, z. B. aus Kork, hält viele Jahre lang durch.');
  assert.deepEqual(leadAndRest('Too short. A second sentence joins a short opener like that one. Then the rest.')[1], 'Then the rest.');
  assert.deepEqual(leadAndRest('One line only'), ['One line only', '']);
  assert.deepEqual(leadAndRest(''), ['', '']);
  // Nothing is lost: the two parts are the whole text.
  for (const b of Object.values(MOOD_BOARDS)) {
    for (const text of Object.values(b.intro)) {
      const [lead, rest] = leadAndRest(text);
      assert.equal([lead, rest].filter(Boolean).join(' '), text.trim().replace(/([.!?])\s+/g, '$1 '));
    }
  }
});

test('folded text stays in the page, and the age answer on the popcorn page starts open', () => {
  const html = renderToStaticMarkup(createElement(Fold, { label: 'How we pick', hint: 'bags', children: 'By rating' }));
  assert.match(html, /^<details class="fold "><summary>.*How we pick.*: bags.*<\/summary>.*By rating.*<\/details>$/);
  for (const lang of LANGS) {
    const { faq } = popcornCopy(lang);
    assert.equal(faq.filter((f) => f.open).length, 1, lang);
    assert.match(faq.find((f) => f.open)!.answer, /3/, lang);
    assert.equal((renderToStaticMarkup(createElement(FaqFolds, { items: faq })).match(/<details[^>]* open/g) || []).length, 1, lang);
    assert.ok(!JSON.stringify(faqJsonLd(faq)).includes('"open"'), lang);
  }
});

test('the hero shows three photos or none, and the Israeli rule once', () => {
  const photos = [1, 2, 3, 4].map((n) => ({ id: String(n), title: `Bag ${n}`, imageUrl: `https://ae01.alicdn.com/kf/${n}.jpg`, price: n }));
  const hero = (region: string, list: typeof photos) =>
    renderToStaticMarkup(createElement(PageHero, { region, tone: 'bags', title: 'Bags', chips: ['4 picks', null, false], note: 'We may earn a commission.', photos: list, money }));
  assert.equal((hero('il', photos).match(/<img/g) || []).length, 3);
  assert.ok(!hero('il', photos.slice(0, 2)).includes('<img'));
  assert.equal(hero('il', photos).split(dutyFreeLine('il')!).length, 2);
  assert.ok(!hero('eu', photos).includes('$75'));
  assert.ok(hero('eu', photos).includes('commission'));
});

test('a card leaves the duty-free line to the page but still says when VAT is added', () => {
  const card = (price: number, dutyOnPage: boolean) =>
    renderToStaticMarkup(createElement(ProductCard, { product: { id: '1', title: 'Bag', price, currency: 'ILS' }, currencySymbol: '₪', region: 'il', rtl: true, locale: 'he', dutyOnPage }));
  assert.match(card(20, false), /data-landed-cost="duty-free"/);
  assert.doesNotMatch(card(20, true), /data-landed-cost/);
  assert.match(card(900, true), /data-landed-cost="vat"/);
});
