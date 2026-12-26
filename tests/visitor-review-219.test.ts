import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Pick } from '../lib/picks';
import { settleCard, toFeedCard, underUsual } from '../lib/feed';
import { feedCopy } from '../lib/feed-copy';
import { buyCopy } from '../lib/buy-copy';
import { euDutyNote } from '../lib/eu-duty';
import { picksCopy } from '../lib/pdp-picks';

const LANGS = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'];
const src = (f: string) => readFileSync(join(__dirname, '..', '..', f), 'utf8');

let n = 0;
function pick(over: Partial<Pick> = {}): Pick {
  n += 1;
  return {
    productId: String(9000 + n),
    perDay: 16,
    recentPerDay: 53,
    surge: 3.3,
    spanDays: 13,
    priceNow: 1.79,
    priceMedian: 1.69,
    dropPct: -6,
    asOf: '2026-12-26',
    priceSeries: [1.69, 1.69, 1.5, 1.82, 1.69, 1.79],
    title: `cable ties organizer ${n}`,
    price: 1.79,
    currency: 'EUR',
    imageUrl: 'https://ae-pic-a1.aliexpress-media.com/kf/x.jpg',
    rating: 98,
    volume: 17000,
    category: 'desk',
    reason: 'surging',
    score: 50,
    ...over,
  };
}

test('a card priced above its usual price is not marked as under it', () => {
  assert.equal(underUsual(1.79, 1.69), false);
  assert.equal(underUsual(1.69, 1.69), false);
  assert.equal(underUsual(1.5, 1.69), true);
  assert.equal(underUsual(1.5, null), false);
  const card = toFeedCard(pick(), 'en', '€', 'en-IE', 4.9);
  assert.equal(card.underUsual, false);
  assert.equal(card.median, 1.69);
  const below = toFeedCard(pick({ price: 1.5, priceNow: 1.5 }), 'en', '€', 'en-IE', 4.9);
  assert.equal(below.underUsual, true);
});

test('the shown price decides whether a card is under its usual price', () => {
  const t = feedCopy('en');
  const card = toFeedCard(pick({ price: 1.6, priceNow: 1.6 }), 'en', '€', 'en-IE', 4.9);
  assert.equal(card.underUsual, true);
  assert.equal(settleCard({ ...card, price: 1.79 }, undefined, t)?.underUsual, false);
  const above = toFeedCard(pick(), 'en', '€', 'en-IE', 4.9);
  assert.equal(settleCard({ ...above, price: 1.6 }, undefined, t)?.underUsual, true);
});

test('the buy button says "View deal" only when the card is under its usual price', () => {
  const rail = src('components/RailCard.tsx');
  assert.match(rail, /c\.underUsual === false \? buyCopy\(getRegion\(region\)\.lang\)\.ctaCheck : buyCopy\(getRegion\(region\)\.lang\)\.ctaShort/);
  for (const lang of LANGS) {
    const c = buyCopy(lang);
    assert.ok(c.ctaCheck && c.ctaCheck !== c.ctaShort, lang);
    assert.ok(c.ctaCheck.length <= 16, `${lang}: ${c.ctaCheck}`);
    assert.doesNotMatch(c.ctaCheck, /deal|offer|offerta|דיל|предлож|Angebot/i, lang);
  }
});

test('a surging card carries no multiplier stamp and keeps its daily figure', () => {
  const en = toFeedCard(pick(), 'en', '€', 'en-IE', 4.9);
  assert.equal(en.badge, '');
  assert.equal(en.why, '53 sold a day lately');
  assert.doesNotMatch(src('lib/home-props.ts'), /t\.surge\(/);
});

test('the EU duty note says the duty may apply and points to the checkout total', () => {
  const now = Date.parse('2026-12-26');
  for (const [region, lang] of [['eu', 'en'], ['de', 'de'], ['fr', 'fr'], ['it', 'it'], ['es', 'es']] as const) {
    const note = euDutyNote(region, lang, 1.79, now)!.note;
    assert.match(note, /AliExpress/, lang);
    assert.doesNotMatch(note, /seller or importer|Verkäufer oder Importeur|vendeur ou l’importateur|venditore o l’importatore|vendedor o el importador/, lang);
    assert.match(note, /€150|150 €/, lang);
  }
  assert.match(euDutyNote('eu', 'en', 1.79, now)!.note, /may apply/);
});

test('the trending page says the list and the product page use the latest daily records', () => {
  const page = src('pages/[region]/trending.tsx');
  assert.doesNotMatch(page, /product page shows the AliExpress price when you open it/);
  assert.match(page, /The list and the product page both use our latest daily price records/);
});

test('the similar row is headed "Similar listings" and says they are not confirmed better buys', () => {
  for (const lang of LANGS) {
    const c = picksCopy(lang);
    assert.ok(c.instead && c.insteadNote, lang);
    assert.doesNotMatch(c.instead, /Instead|במקום|À la place|Stattdessen|En lugar|Al posto|Вместо/, lang);
  }
  assert.equal(picksCopy('en').instead, 'Similar listings');
  assert.equal(picksCopy('en').insteadNote, 'These are not confirmed better buys.');
  assert.match(src('components/PdpPicks.tsx'), /t\.insteadNote/);
});
