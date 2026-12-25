import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HeadManagerContext } from 'next/dist/shared/lib/head-manager-context.shared-runtime';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { REGIONS } from '../lib/regions';
import { PDP_COPY } from '../lib/pdp-copy';
import { PDP_BODY_COPY } from '../lib/pdp-body-copy';
import { buyCopy } from '../lib/buy-copy';
import { picksCopy } from '../lib/pdp-picks';
import { savedCopy } from '../lib/saved-prices';
import { consentScope, MAIL_COPY } from '../lib/mail-copy';
import { REVIEWS_COPY } from '../components/BuyerReviews';
import { pdpAboutText, buildPdpFaq, buildPdpSpecs } from '../lib/pdp';
import { oneDecimal, priceText, shortCount, type PageLang } from '../lib/page-format';
import { verdictLabel, verdictReason, type Verdict } from '../lib/verdict';
import VerdictCard from '../components/VerdictCard';
import ProductPage from '../pages/[region]/product/[id]';
import { getTrendReason, risingReason } from '../pages/[region]/trending';
import HomePage from '../pages/[region]/index';
import WishlistPage from '../pages/[region]/wishlist';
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

test('the consent sentence German pages showed before is still accepted', () => {
  assert.equal(
    consentScope('Wir schicken Ihnen eine E-Mail, wenn der Preis Ihrer gespeicherten Artikel sinkt, und Sie können sich mit einem Klick abmelden.'),
    'alerts'
  );
});

test('every rating from 0 to 100% reads as before in English and Hebrew, and as the same number elsewhere', () => {
  for (let tenths = 0; tenths <= 1000; tenths++) {
    const rating = tenths / 10;
    const was = (rating / 20).toFixed(1);
    for (const lang of LANGS) assert.equal(oneDecimal(rating / 20, lang, 1), lang === 'en' || lang === 'he' ? was : was.replace('.', ','), `${lang} ${rating}`);
    for (const volume of [0, 999, 1000, 9999, 12345]) {
      const sold = volume >= 1000 ? `${(volume / 1000).toFixed(1)}k` : String(volume);
      const stars = rating / 20;
      const [en, he] =
        volume >= 10000 ? [`${sold} sold`, `נמכר ${sold} פעמים`]
        : stars >= 4.7 && volume >= 1000 ? [`Rated ${was} · ${sold} sold`, `דירוג מעולה ${was} · ${sold} נמכרו`]
        : stars >= 4.5 ? [`Top rated ${was}`, `דירוג גבוה ${was}`]
        : ['Trending now', 'טרנד חם עכשיו'];
      const p = { rating, volume } as SearchProduct;
      assert.equal(getTrendReason(p, 'en'), en);
      assert.equal(getTrendReason(p, 'he'), he);
    }
  }
  assert.equal(getTrendReason({ rating: 97, volume: 500 } as SearchProduct, 'de'), 'Top bewertet: 4,8');
  // The structured data names the language's words with the number written the old way.
  for (const perDay of [1, 1.25, 2.35, 9.96, 10.5, 1234]) {
    const n = perDay >= 10 ? Math.round(perDay) : Math.round(perDay * 10) / 10;
    assert.equal(risingReason(perDay, 'en'), `~${n} sold a day this week`);
    assert.equal(risingReason(perDay, 'de', 'en'), `~${n} Verkäufe pro Tag diese Woche`);
  }
});

const plain = (s: string) => s.replace(/\s/g, ' ');
const good = { kind: 'good', isLowest: false, spanDays: 51, vsMedianPct: -9, median: 12.5, low: 11, high: 14, perDay: 3 } as Verdict;
const card = (lang: PageLang) =>
  plain(renderToStaticMarkup(createElement(VerdictCard, {
    verdict: good, spark: { solid: ['0,0 1,1'], gaps: [] }, rating: 97, ratingCount: 30, currency: 'EUR', currencySymbol: '€', rtl: false, lang,
    drop: { pct: 20, wasPrice: 12.5, wasDay: '2026-12-01', seen: 9 } as any, priceNow: 10,
  })));

test('the verdict card writes prices and the rating the way the page does', () => {
  assert.match(card('en'), /€12\.50[^]*€10\.00[^]*4\.8 · 30[^]*€11\.00[^]*€14\.00/);
  for (const lang of ['fr', 'de', 'es', 'it', 'ru'] as const) {
    const html = card(lang);
    assert.match(html, /12,50 €[^]*10,00 €[^]*4,8 · 30[^]*11,00 €[^]*14,00 €/, lang);
    assert.doesNotMatch(html, /€\d|4\.8/, lang);
  }
});

test('the price table names the price in the page’s format', () => {
  const product = { title: 'X', price: 12.5, originalPrice: 20, currency: 'EUR', rating: 96, volume: 5 } as unknown as SearchProduct;
  const prices = (lang: PageLang) => buildPdpSpecs(product, lang).slice(0, 2).map((r) => plain(r.value));
  for (const lang of ['fr', 'de', 'es', 'it', 'ru'] as const) assert.deepEqual(prices(lang), ['12,50 €', '20,00 €'], lang);
  assert.deepEqual(prices('en'), ['12.50 EUR', '20.00 EUR']);
});

/** A page as the server writes it: what goes in the body, and the title. */
function page(el: any, region: string) {
  let head: any[] = [];
  const manager = { mountedInstances: new Set(), updateHead: (h: any[]) => { head = h; } };
  const router = { asPath: `/${region}`, pathname: '', route: '', query: { region }, events: { on() {}, off() {} }, isReady: true };
  const body = renderToStaticMarkup(createElement(HeadManagerContext.Provider, { value: manager as any }, createElement(RouterContext.Provider, { value: router as any }, el)));
  const schema = head.map((h) => h.props.dangerouslySetInnerHTML?.__html).filter(Boolean).join('');
  return { body: plain(body), schema, title: String([head.find((h) => h.type === 'title')?.props.children].flat().join('')) };
}

test('the saved list’s page title is in the page’s language', () => {
  for (const [region, title] of [['us', 'My Wishlist'], ['il', 'המועדפים שלי'], ['fr', 'Mes favoris'], ['de', 'Meine Wunschliste'], ['es', 'Mis favoritos'], ['it', 'I miei preferiti'], ['ru', 'Моё избранное']]) {
    assert.equal(page(createElement(WishlistPage), region).title, `${title} | Shopli`);
  }
});

test('the structured data describes the product in the words the page shows', () => {
  const product = { id: '1', title: 'X', price: 12.5, currency: 'EUR', rating: 97, volume: 5, imageUrl: 'https://ae01.alicdn.com/a.jpg', affiliateLink: 'https://s.click.aliexpress.com/e/_a' };
  for (const region of ['eu', 'fr', 'de', 'il'] as const) {
    const lang = REGIONS[region].lang as PageLang;
    const about = pdpAboutText(product as unknown as SearchProduct, lang);
    const props = {
      region, config: REGIONS[region], product, productId: '1', rtl: lang === 'he', description: '', about, specs: [], pros: [], cons: [], faq: [], related: [], rail: { tier: 'similar', items: [] }, picks: null,
      reviews: null, otherStore: null, verdict: good, drop: null, priceDay: null, sparkline: { solid: [], gaps: [] }, indexing: { noindex: false, canonicalId: null, hideFromGoogle: false },
    };
    const { schema } = page(createElement(ProductPage as any, props), region);
    assert.ok(schema.includes(JSON.stringify(about)) && schema.includes(`"name":"${PDP_COPY[lang].home}"`), region);
  }
});

test('the line under the buy button counts one order as one', () => {
  const line = (region: 'fr' | 'de' | 'es' | 'it', volume: number) => {
    const product = { id: '1', title: 'X', price: 12.5, currency: 'EUR', rating: 97, volume, imageUrl: 'https://ae01.alicdn.com/a.jpg', affiliateLink: 'https://s.click.aliexpress.com/e/_a' };
    const props = {
      region, config: REGIONS[region], product, productId: '1', rtl: false, description: '', about: '', specs: [], pros: [], cons: [], faq: [], related: [], rail: { tier: 'similar', items: [] }, picks: null,
      reviews: null, otherStore: null, verdict: good, drop: null, priceDay: null, sparkline: { solid: [], gaps: [] }, indexing: { noindex: false, canonicalId: null, hideFromGoogle: false },
    };
    return page(createElement(ProductPage as any, props), region).body;
  };
  for (const [region, one, many] of [['fr', 'commande', 'commandes'], ['de', 'Bestellung', 'Bestellungen'], ['es', 'pedido', 'pedidos'], ['it', 'ordine', 'ordini']] as const) {
    assert.match(line(region, 1), new RegExp(`(?<!\\d)1\\+ ${one}(?!\\p{L})`, 'u'), region);
    assert.match(line(region, 2), new RegExp(`(?<!\\d)2\\+ ${many}(?!\\p{L})`, 'u'), region);
  }
});

test('an old price is not judged: the card says when it was read, in every language', () => {
  const verdict = { kind: 'fair', isLowest: false, readings: 12, spanDays: 51, median: 2.64, low: 2.5, high: 2.9, vsMedianPct: 2, perDay: null } as unknown as Verdict;
  const card = (lang: PageLang, over: object = {}) =>
    plain(renderToStaticMarkup(createElement(VerdictCard, { verdict, spark: { solid: ['0,0 1,1'], gaps: [] }, rating: 0, ratingCount: null, currency: 'USD', currencySymbol: '$', rtl: lang === 'he', lang, priceNow: 2.7, ...over })));
  for (const lang of LANGS as PageLang[]) {
    const { old, daysAgo, days, vsUsual, today } = PDP_COPY[lang].check;
    const stale = card(lang, { priceDay: '2026-12-11' });
    assert.ok(stale.includes(old) && stale.includes('11'), lang);
    for (const gone of [verdictLabel('fair', lang), vsUsual, daysAgo(51), `>${today}<`]) assert.ok(!stale.includes(gone), `${lang}: ${gone}`);
    assert.ok(card(lang).includes(verdictLabel('fair', lang)), lang);
    const fresh = card(lang, { verdict: { ...verdict, kind: 'new', median: null, vsMedianPct: null }, spark: { solid: [], gaps: [] } });
    assert.ok(!fresh.includes(days(51)), `${lang}: a product new to us does not count days`);
  }
  assert.equal(PDP_COPY.en.check.days(1), '1 day');
  assert.equal(PDP_COPY.he.check.days(1), 'יום אחד');
});

test('a list price a cent above the price is not shown as a saving', () => {
  const rows = (originalPrice: number) => buildPdpSpecs({ title: 'X', price: 1.69, originalPrice, currency: 'USD', discount: '1%', volume: 0 } as unknown as SearchProduct, 'en').map((r) => r.label);
  const { listPrice, sellerDiscount } = PDP_BODY_COPY.en;
  assert.ok(!rows(1.7).includes(listPrice) && !rows(1.7).includes(sellerDiscount));
  assert.ok(rows(3).includes(listPrice) && rows(3).includes(sellerDiscount));
});

test('the home and product pages invite to the Telegram channel in Hebrew, Spanish and Italian, and nowhere else', () => {
  const render = (region: string, el: any) =>
    renderToStaticMarkup(createElement(HeadManagerContext.Provider, { value: { mountedInstances: new Set(), updateHead() {} } as any },
      createElement(RouterContext.Provider, { value: { asPath: `/${region}`, pathname: '', route: '', query: { region }, events: { on() {}, off() {} }, isReady: true } as any }, el)));
  const pages = (region: string, tgChannel = REGIONS[region].tgChannel) => {
    const config = { ...REGIONS[region], tgChannel };
    const rtl = config.lang === 'he';
    const product = { id: '1', title: 'X', price: 12.5, currency: config.currency, rating: 97, volume: 5, imageUrl: 'https://ae01.alicdn.com/a.jpg', affiliateLink: 'https://s.click.aliexpress.com/e/_a' };
    const pdp = {
      region, config, product, productId: '1', rtl, description: '', about: '', specs: [], pros: [], cons: [], faq: [], related: [], rail: { tier: 'similar', items: [] }, picks: null,
      reviews: null, otherStore: null, verdict: good, drop: null, priceDay: null, sparkline: { solid: [], gaps: [] }, indexing: { noindex: false, canonicalId: null, hideFromGoogle: false },
    };
    const home = { region, config, rtl, drops: [], sellers: [], chips: [], moodLinks: [], guides: [], asOf: null, saleReport: false, openGiftThemes: [], feed: null };
    return { home: render(region, createElement(HomePage as any, home)), pdp: render(region, createElement(ProductPage as any, pdp)) };
  };
  for (const [region, join] of [['il', 'הצטרפו לערוץ'], ['es', 'Únete al canal'], ['it', 'Iscriviti al canale']]) {
    for (const [place, html] of Object.entries(pages(region, 'test_channel'))) {
      assert.match(html, new RegExp(`<a href="https://t\\.me/test_channel"[^>]*data-cta="${place}_telegram_invite"[^>]*>${join}</a>`), `${region} ${place}`);
    }
  }
  for (const region of ['ru', 'eu', 'us', 'uk', 'fr', 'de', 'es', 'it']) {
    for (const [place, html] of Object.entries(pages(region))) assert.doesNotMatch(html, /telegram_invite/, `${region} ${place}`);
  }
});
