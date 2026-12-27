import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { TREND_THEMES, OWNED_NAMES, factsFor, fitsTheme, liveThemes, themeBySlug, themeOpen, themeTiles, themeWords } from '../lib/trend-themes';
import { THEME_COPY, THEME_REGIONS } from '../lib/trend-theme-copy';
import { MIN_PER_SECTION, PER_SECTION, onePerPhoto, sectionFrom } from '../lib/trend-theme-build';
import { themeSitemapUrls } from '../lib/trend-page-sitemap';
import { otherListingId } from '../lib/listing-number';
import { isTrendRegion } from '../lib/trend-page';
import { getRegion } from '../lib/regions';
import TrendThemeView from '../components/TrendThemeView';

const day = (s: string) => new Date(`${s}T12:00:00Z`);
const slot = (theme: string, key: string) => themeBySlug(theme)!.slots.find((s) => s.key === key)!;
const sold = (title: string, over = {}) => ({ id: '3256800000000001', title, volume: 500, rating: 97, ...over });

const strings = () => TREND_THEMES.flatMap((t) => [
  ...(['title', 'metaTitle', 'metaDesc', 'hub', 'h1', 'intro'] as const).map((k) => [`${t.slug}.${k}`, t[k]] as const),
  ...(t.notice ? [[`${t.slug}.notice`, t.notice] as const] : []),
  ...t.facts.map((f, i) => [`${t.slug}.fact${i}`, f.text] as const),
  ...t.faq.flatMap((f, i) => [[`${t.slug}.q${i}`, f.question] as const, [`${t.slug}.a${i}`, f.answer] as const]),
  ...t.slots.flatMap((s) => (['caption', 'line', 'tip'] as const).map((k) => [`${t.slug}.${s.key}.${k}`, s[k]] as const)),
]);

test('every theme is complete: dates in order, a lead section, searches, and a source for each fact', () => {
  assert.equal(new Set(TREND_THEMES.map((t) => t.slug)).size, TREND_THEMES.length);
  for (const t of TREND_THEMES) {
    assert.match(t.slug, /^[a-z0-9-]+$/);
    for (const d of [t.from, t.until, t.readOn]) assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(t.readOn <= t.from && t.from < t.until, t.slug);
    assert.ok(t.slots.some((s) => s.key === t.hero), `${t.slug} hero`);
    assert.ok(t.slots.length >= 4 && t.slots.length <= 6, t.slug);
    for (const s of t.slots) assert.ok(s.keywords.length >= 1 && s.keywords.length <= 2, `${t.slug}.${s.key}: each search is a call per render`);
    for (const f of t.facts) assert.match(f.source.url, /^https:\/\//);
    for (const r of THEME_REGIONS) assert.ok(factsFor(t, r).length >= 1, `${t.slug} has nothing to say about ${r}`);
  }
  for (const r of THEME_REGIONS) assert.ok(isTrendRegion(r), r);
});

test('both languages are written, in their own script, at search-result length', () => {
  for (const [name, l] of strings()) {
    assert.ok(l.en.length > 3 && l.he.length > 3, name);
    assert.ok(/[\u05D0-\u05EA]/.test(l.he), `${name} he`);
    assert.ok(!/[\u05D0-\u05EA]/.test(l.en), `${name} en`);
    assert.ok(!/[\u2013\u2014]/.test(l.en + l.he), `${name} has a dash`);
    assert.ok(!/arriv\w* (by|before)|delivered by|guarantee|amazon|temu|shein/i.test(l.en), name);
  }
  for (const t of TREND_THEMES) for (const lang of ['en', 'he'] as const) {
    assert.ok(t.metaTitle[lang].length <= 70, `${t.slug} ${lang} title ${t.metaTitle[lang].length}`);
    assert.ok(t.metaDesc[lang].length <= 175, `${t.slug} ${lang} description ${t.metaDesc[lang].length}`);
  }
  assert.deepEqual(Object.keys(THEME_COPY.he).sort(), Object.keys(THEME_COPY.en).sort());
});

test('a theme named after a studio\'s work says it is not official, and shows no listing that uses a name', () => {
  for (const t of TREND_THEMES) {
    if (OWNED_NAMES.test(`${t.metaTitle.en} ${t.h1.en}`)) {
      assert.match(t.notice?.en ?? '', /not official/i, t.slug);
      assert.match(t.metaDesc.en, /not official/i, t.slug);
    }
    for (const s of t.slots) assert.ok(!s.keywords.some((k) => OWNED_NAMES.test(k)), `${t.slug}.${s.key} searches for a protected name`);
  }
  const candles = slot('wizard-style-gifts', 'candles');
  assert.ok(fitsTheme(candles, sold('12 PCs LED Floating Candles with Magic Wand Remote')));
  assert.ok(!fitsTheme(candles, sold('LED Floating Candles Harry Themed Party Decoration')));
  assert.ok(!fitsTheme(candles, sold('Hogwarts Floating Candles')));
  assert.ok(fitsTheme(slot('lunar-new-year-2027', 'tea'), sold('Pottery Kung Fu Tea Set')), 'pottery is not Potter');
});

test('listings seen to copy a film are blocked under both of their numbers', () => {
  const nook = slot('craft-night', 'book-nook');
  assert.ok(fitsTheme(nook, sold('DIY Book Nook Kit')));
  for (const id of ['3256807466457341', otherListingId('3256807466457341')!]) assert.ok(!fitsTheme(nook, sold('DIY Book Nook Kit', { id })), id);
});

test('a listing needs a sales record and good feedback', () => {
  const s = slot('craft-night', 'crochet');
  assert.ok(!fitsTheme(s, sold('Crochet Kit for Beginners', { volume: 99 })));
  assert.ok(!fitsTheme(s, sold('Crochet Kit for Beginners', { rating: 89 })));
  assert.ok(!fitsTheme(s, { id: '1', title: 'Crochet Kit for Beginners' }), 'an unknown record does not pass');
});

test('slot words keep the product and drop the look-alikes', () => {
  const yes: Array<[string, string, string]> = [
    ['wizard-style-gifts', 'library', 'DIY Book Nook Kit Magic Library Wooden Bookshelf Insert'],
    ['wizard-style-gifts', 'journals', 'Retro Leather Journal Notebook Tree of Life'],
    ['wizard-style-gifts', 'potions', '50pcs Vintage Potion Bottle Labels Stickers'],
    ['lunar-new-year-2027', 'decor', '2027 Chinese New Year Decoration Hanging Tassel'],
    ['lunar-new-year-2027', 'goat', '2027 Year of the Goat Brooch'],
    ['craft-night', 'diamond', '5D DIY Diamond Painting Kit Ocean'],
    ['hotel-at-home', 'pillowcases', 'Satin Pillowcase for Hair and Skin'],
    ['hotel-at-home', 'lamp', 'Cordless Table Lamp Touch Dimmable'],
  ];
  const no: Array<[string, string, string]> = [
    ['wizard-style-gifts', 'library', 'Mysterious Telephone Booth Book Nook Library'],
    ['wizard-style-gifts', 'candles', 'Floating Candle for Pool Water'],
    ['lunar-new-year-2027', 'decor', 'New Year Christmas Balloon Set'],
    ['lunar-new-year-2027', 'decor', '2026 Year of the Horse Chinese New Year Decoration'],
    ['lunar-new-year-2027', 'goat', 'Goat Milk Soap Year Supply'],
    ['craft-night', 'diamond', 'Diamond Painting Pen Tool Set'],
    ['wizard-style-gifts', 'potions', 'Potion Bottle Necklace'],
    ['craft-night', 'book-nook', 'Wooden Doll House Furniture Kit'],
    ['hotel-at-home', 'towels', 'Portable Fishing Towel Absorbent Cotton'],
    ['hotel-at-home', 'lamp', 'Foldable Student Desk Lamp Rechargeable Touch'],
    ['hotel-at-home', 'lamp', 'RGB Touch Bedside Lamp 16 Colors'],
  ];
  for (const [t, k, title] of yes) assert.ok(fitsTheme(slot(t, k), sold(title)), title);
  for (const [t, k, title] of no) assert.ok(!fitsTheme(slot(t, k), sold(title)), title);
});

test('a theme is served between its two dates, only where it is written', () => {
  const t = themeBySlug('lunar-new-year-2027')!;
  assert.ok(themeOpen(t, day('2027-02-20')));
  assert.ok(!themeOpen(t, day('2027-02-21')));
  assert.ok(!themeOpen(t, day('2026-12-26')));
  const listed = TREND_THEMES.filter((x) => !x.draft && themeOpen(x, day('2027-01-05')));
  assert.deepEqual(liveThemes('us', day('2027-01-05')), listed);
  assert.deepEqual(liveThemes('de', day('2027-01-05')), []);
  assert.ok(!themeTiles('il', 'he', 'craft-night', day('2027-01-05')).some((x) => x.slug === 'craft-night'));
  const urls = themeSitemapUrls('eu', day('2027-01-05'));
  assert.equal(urls.length, listed.length);
  assert.ok(urls.every((u) => !u.hidden) && themeSitemapUrls('us', day('2027-01-05')).every((u) => u.hidden));
  assert.deepEqual(themeSitemapUrls('eu', day('2028-01-05')), []);
});

const listing = (n: number, over = {}) => ({ id: `100500000000000${n}`, title: `Item ${n} kit`, price: 10, imageUrl: `https://x/${n}.jpg`, rating: 95, volume: 1000, ...over });

test('a section leads with the best rated pick, one card per photo, and is left out when there is nothing to compare', () => {
  assert.equal(sectionFrom([listing(1)]), null);
  assert.equal(onePerPhoto([listing(1), listing(2, { imageUrl: 'https://x/1.jpg' })]).length, 1);
  const s = sectionFrom([listing(1), listing(2, { rating: 99, volume: 4000 }), listing(3), listing(4), listing(5), listing(6, { price: 0 })])!;
  assert.equal(s.pick.id, listing(2).id);
  assert.equal(s.products[0].id, s.pick.id);
  assert.equal(s.products.length, PER_SECTION + 1);
  const dear = sectionFrom([listing(1), listing(2), listing(3, { price: 90, rating: 100 })])!;
  assert.notEqual(dear.pick.id, listing(3).id, 'a listing over twice the middle price is not the pick');
  const cheap = sectionFrom([listing(1, { price: 3, rating: 100, volume: 9000 }), listing(2, { price: 27 }), listing(3, { price: 35 })])!;
  assert.equal(cheap.pick.id, listing(2).id, 'nor is one under half of it, which is often a single piece of the set in the photo');
  const bait = sectionFrom([listing(1, { price: 0.1 }), listing(2), listing(3), listing(4)])!;
  assert.ok(!bait.products.some((p) => p.price < 1), 'a price at a small fraction of the middle one is not shown');
  assert.ok(MIN_PER_SECTION >= 2);
});

const router = { asPath: '/', pathname: '', query: {}, events: { on() {}, off() {} }, isReady: true } as any;
const render = (props: any) => renderToStaticMarkup(createElement(RouterContext.Provider, { value: router }, createElement(TrendThemeView, props)));

test('the page prints the pick, the total and the sources, and holds up with no products', () => {
  const t = themeBySlug('wizard-style-gifts')!;
  const product = (n: number, price: number) => ({ ...listing(n), price, originalTitle: null, originalPrice: null, currency: 'EUR', affiliateLink: `/api/go?id=100500000000000${n}`, reviewCount: 0, shopName: null, discount: null, freeShipping: false, promoCode: null });
  const sections = [
    { key: 'candles', pickId: product(1, 12).id, products: [product(1, 12), product(2, 9)] },
    { key: 'seals', pickId: product(3, 5.5).id, products: [product(3, 5.5), product(4, 7)] },
  ];
  for (const region of ['eu', 'il']) {
    const words = themeWords(t, region, getRegion(region).lang);
    const html = render({ region, words, data: { sections, checkedAt: '2026-12-28T08:00:00Z' }, others: themeTiles(region, getRegion(region).lang, t.slug, day('2027-01-05')) });
    assert.ok(html.includes('17.50'), 'the total of the two picks');
    assert.ok(html.includes(words.notice!) && html.includes('trends.google.com'));
    assert.ok(!html.includes('id="library"'), 'an empty section is not shown');
    const empty = render({ region, words, data: { sections: [], checkedAt: '2026-12-28T08:00:00Z' }, others: [] });
    assert.ok(empty.includes('data-reload'));
  }
});
