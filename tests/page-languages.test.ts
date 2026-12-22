import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REGIONS } from '../lib/regions';
import { PDP_COPY } from '../lib/pdp-copy';
import { PDP_BODY_COPY } from '../lib/pdp-body-copy';
import { buyCopy } from '../lib/buy-copy';
import { picksCopy } from '../lib/pdp-picks';
import { savedCopy } from '../lib/saved-prices';
import { consentScope, EARLIER_ALERT_CONSENTS, MAIL_COPY } from '../lib/mail-copy';
import { REVIEWS_COPY } from '../components/BuyerReviews';
import { pdpAboutText, buildPdpFaq, buildPdpSpecs } from '../lib/pdp';
import { priceText, shortCount, type PageLang } from '../lib/page-format';
import { verdictLabel, verdictReason, type Verdict } from '../lib/verdict';
import type { SearchProduct } from '../lib/aliexpress';

const LANGS = [...new Set(Object.values(REGIONS).map((r) => r.lang))];

/** Every text of a copy object by path; a function is called with 2 for each value. */
function texts(value: unknown, path = ''): Record<string, string> {
  if (typeof value === 'function') return { [path]: String(value(2, 2, 2, 2)) };
  if (value === null || typeof value !== 'object') return { [path]: String(value ?? '') };
  return Object.assign({}, ...Object.entries(value).map(([k, v]) => texts(v, `${path}.${k}`)));
}

const productPage = (lang: PageLang) =>
  texts({
    page: PDP_COPY[lang],
    body: PDP_BODY_COPY[lang],
    buy: buyCopy(lang),
    picks: picksCopy(lang),
    saved: savedCopy(lang),
    reviews: REVIEWS_COPY[lang],
    alert: MAIL_COPY[lang].alert,
    form: MAIL_COPY[lang].form,
    consent: MAIL_COPY[lang].consentAlerts,
  });

/** Words that really are the same in both languages. */
const SAME_AS_ENGLISH: Partial<Record<PageLang, string[]>> = { fr: ['Surprise'], it: ['Home'] };

test('every product page text is written in the page’s language', () => {
  const english = productPage('en');
  for (const lang of LANGS.filter((l) => l !== 'en')) {
    const got = productPage(lang);
    for (const [path, text] of Object.entries(english)) {
      assert.ok(got[path]?.trim() && !/undefined/.test(got[path]), `${lang}${path} is missing`);
      if (!SAME_AS_ENGLISH[lang]?.includes(text)) assert.notEqual(got[path], text, `${lang}${path} is English`);
    }
  }
});

/** Singular and plural of the words that follow a count. English and Hebrew keep their wording as it was. */
const FORMS: Partial<Record<PageLang, [string, string][]>> = {
  fr: [['jour', 'jours'], ['note', 'notes'], ['commande', 'commandes'], ['unité', 'unités'], ['écrit', 'écrits'], ['acheteur', 'acheteurs'], ['utile', 'utiles']],
  de: [['Tag', 'Tage'], ['Tag', 'Tagen'], ['Käuferbewertung', 'Käuferbewertungen'], ['Bewertung', 'Bewertungen'], ['Bestellung', 'Bestellungen'], ['Rezension', 'Rezensionen'], ['Käufer hat', 'Käufer haben'], ['Stück', 'Stück']],
  es: [['día', 'días'], ['valoración', 'valoraciones'], ['pedido', 'pedidos'], ['unidad', 'unidades'], ['reseña', 'reseñas'], ['comprador valoró', 'compradores valoraron']],
  it: [['giorno', 'giorni'], ['valutazione', 'valutazioni'], ['ordine', 'ordini'], ['pezzo', 'pezzi'], ['recensione', 'recensioni'], ['acquirente ha', 'acquirenti hanno']],
};

function counted(lang: Exclude<PageLang, 'en' | 'he'>): Record<string, (n: number) => string> {
  const { check, ratings } = PDP_COPY[lang];
  const body = PDP_BODY_COPY[lang];
  const reviews = REVIEWS_COPY[lang];
  const buy = buyCopy(lang);
  const verdict = (isLowest: boolean) => (n: number) => verdictReason({ kind: 'good', isLowest, spanDays: n, vsMedianPct: -9, median: 7, low: 7, high: 7 } as Verdict, lang, () => 'X');
  return {
    ratings: (n) => ratings(`${n}`, n),
    days: check.days,
    daysAgo: check.daysAgo,
    chart: (n) => check.chart(n, 'X', 'X'),
    dropLine: (n) => check.dropLine('X', n, 'X', 'X'),
    orders: (n) => body.about.orders(`${n}`, n),
    units: (n) => body.units(`${n}`, n),
    tracked: buy.tracked,
    'reviews.ratings': (n) => reviews.ratings(`${n}`, n),
    'reviews.written': (n) => reviews.written(`${n}`, n),
    'reviews.fitOf': (n) => reviews.fitOf(`${n}`, n),
    'reviews.moreWorth': (n) => reviews.moreWorth(`${n}`, n),
    lowest: verdict(true),
    good: verdict(false),
  };
}

test('a count of 0, 1, 2, 5 or 21 takes the right form of the word', () => {
  const has = (text: string, word: string) => new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'u').test(text);
  for (const [lang, pairs] of Object.entries(FORMS) as [Exclude<PageLang, 'en' | 'he'>, [string, string][]][]) {
    for (const [name, say] of Object.entries(counted(lang))) {
      for (const n of [0, 1, 2, 5, 21]) {
        const one = n === 1 || (n === 0 && lang === 'fr');
        const text = say(n).replace(' à ce jour', '');
        assert.ok(text.includes(String(n)), `${lang} ${name}: ${text}`);
        assert.ok(pairs.some((p) => has(text, p[one ? 0 : 1])), `${lang} ${name} for ${n}: ${text}`);
        for (const p of pairs) if (p[0] !== p[1]) assert.ok(!has(text, p[one ? 1 : 0]), `${lang} ${name} for ${n}: ${text}`);
      }
    }
  }
  // Russian needs three forms, so its texts are worded to fit any count.
  for (const [name, say] of Object.entries(counted('ru'))) {
    assert.equal(new Set([0, 1, 2, 5, 21].map((n) => say(n).replace(String(n), '#'))).size, 1, `ru ${name}`);
    assert.doesNotMatch(say(2), /\d\s+(день|дня|дней)/, `ru ${name}`);
  }
});

test('prices and sales figures follow the page’s language; English and Hebrew stay as they were', () => {
  const plain = (s: string) => s.replace(/\s/g, ' ');
  for (const [lang, price, sold] of [
    ['en', '12.50 EUR', '12.0k'],
    ['he', '12.50 EUR', '12.0k'],
    ['fr', '12,50 €', '12 k'],
    ['de', '12,50 €', '12.000'],
    ['es', '12,50 €', '12 mil'],
    ['ru', '12,50 €', '12 тыс.'],
    ['it', '12,50 €', null],
  ] as [PageLang, string, string | null][]) {
    assert.equal(plain(priceText(12.5, 'EUR', lang)), price);
    if (sold) assert.equal(plain(shortCount(12000, lang)), sold);
    assert.equal(shortCount(999, lang), '999');
    assert.equal(priceText(12.5, '', lang), '12.50 ');
  }
});

test('the German product page says du', () => {
  for (const [path, text] of Object.entries(productPage('de'))) {
    if (path === '.reviews.groups.real.sub') continue; // "Ihre eigenen Fotos": the buyers' own
    assert.doesNotMatch(text, /(?<!\p{L})(Sie|Ihr|Ihre[mnrs]?|Ihnen)(?!\p{L})/u, path);
  }
  for (const earlier of EARLIER_ALERT_CONSENTS) assert.equal(consentScope(earlier), 'alerts');
});

test('the price check, description, specs and questions are not English on another language’s page', () => {
  const product = { title: 'X', price: 2, originalPrice: 3, currency: 'EUR', discount: '9%', categoryPath: 'C', shopName: 'S', rating: 96, volume: 1200, freeShipping: false } as unknown as SearchProduct;
  const verdict = (kind: Verdict['kind'], isLowest = false) => ({ kind, isLowest, spanDays: 51, vsMedianPct: 24, median: 2, low: 1, high: 3 }) as Verdict;
  const page = (lang: (typeof LANGS)[number]) => [
    pdpAboutText(product, lang),
    ...buildPdpFaq(product, lang).flatMap((f) => [f.q, f.a]),
    ...(['good', 'fair', 'wait', 'mixed', 'new'] as const).flatMap((k) => [verdictLabel(k, lang), verdictReason(verdict(k), lang, String)]),
    verdictReason(verdict('good', true), lang, String),
    buildPdpSpecs(product, lang).map((r) => r.label).join(),
  ];
  const english = page('en');
  for (const lang of LANGS.filter((l) => l !== 'en')) {
    page(lang).forEach((text, i) => {
      assert.ok(text && !/undefined/.test(text), `${lang} ${i}`);
      assert.notEqual(text, english[i], `${lang}: ${text}`);
    });
  }
});

// `rtl ? hebrew : english` leaves every other language in English. Structured data keeps it on purpose.
test('page texts are chosen by language, not by writing direction', () => {
  for (const f of [
    'pages/[region]/product/[id].tsx',
    'pages/[region]/collection/[collection].tsx',
    'pages/[region]/trending.tsx',
    'components/VerdictCard.tsx',
    'components/VideoHero.tsx',
    'components/BuyerReviews.tsx',
    'components/PdpPicks.tsx',
    'components/PdpRail.tsx',
  ]) {
    const markup = readFileSync(join(process.cwd(), f), 'utf8').split('\n').filter((l) => !/\bname: rtl|ogImage|const title =/.test(l)).join('\n');
    assert.doesNotMatch(markup, /rtl\s*\?\s*\(?\s*(['"`])[^'"`]*[\u0590-\u05FF]/, f);
  }
});
