import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GOOGLE_NAME_MAX, googleName } from '../lib/titles';
import { listingProductsJsonLd, productGroupJsonLd, productJsonLd } from '../lib/seo';
import { buildGmcFeedXml } from '../lib/gmc-feed';

/** Real seller titles over Google's limit, one or more per language. */
const LONG: Record<string, string> = {
  es: 'Cable de carga ultrarrápida de 240 W con conector USB tipo C y revestimiento de nailon, compatible con Samsung, Xiaomi, Huawei y Honor. Incluye pantalla digital LED y funciona como cable de datos y cargador USB C.',
  fr: "Bande lumineuse ambiante RGB USB 5V LED 5050 synchronisation musicale ruban flexible lumières intelligentes pour la maison télécommande application de contrôle pour la décoration de la pièce TV bricolage",
  de: 'Zahnschleifspielzeug mit Katzenminze, Lustiges Interaktives Plüsch-Katzenspielzeug, Quietschendes Kauspielzeug für Kätzchen, Krallen- und Daumenbiss-Spielzeug mit Katzenminze für Katzen',
  it: 'Pelapatate 3-in-1 in acciaio inossidabile con manico in legno di quercia per sbucciare, affettare cipolle, tagliare canna da zucchero e frutta (1/2/3 pezzi)',
  ru: 'Baseus 45 Вт, миниатюрный внешний аккумулятор емкостью 10000 мАч со встроенным кабелем USB-C, компактный, небольшой, обеспечивает быструю зарядку, портативный, подходит для iPhone 18, 17 и Samsung S26.',
  he: 'מייבש שיער TINSOL, הספק 2400W, טכנולוגיית יונים שליליים, ייבוש מהיר, פעולה שקטה, זרימת אוויר חזקה, מתאים לשימוש בסלון, בבית או במלון, כולל תקעים אמריקאי/אירופאי/בריטי/אוסטרלי, עיצוב בצורת פטיש.',
  heNoCommas: 'אוזניות אלחוטיות KEBIDUMEI Open-Ear Bluetooth 5.4 עם חישוק אוזניות TWS אטומות IPX6 איכותיות סטריאו HiFi לספורט Open-Ear Bluetooth 5.4 Earphones Ear Hook TWS Wireless Headphones IPX6 Waterproof Headsets',
  en: 'WiFi Socket Thermostat Tuya 16A Plug Cooling Heating Smart Outlet Temperature Controller Switch Timer Works With Smart Life APP Alexa Google Home Voice for Electric Heater Floor Heating Radiator Hot Wall Greenhouse',
};

test('a long name fits Google’s limit, keeps most of its words and ends on a whole one, in every language', () => {
  for (const [lang, title] of Object.entries(LONG)) {
    const name = googleName(title);
    assert.ok(title.length > GOOGLE_NAME_MAX, `${lang}: the sample is long`);
    assert.ok(name.length <= GOOGLE_NAME_MAX && name.length >= GOOGLE_NAME_MAX * 0.6, `${lang}: ${name.length}`);
    assert.ok(title.startsWith(name), `${lang}: only the seller's words`);
    assert.match(title.slice(name.length), /^[\s,;.(]/, `${lang}: cut between words, got "${name.slice(-20)}"`);
    assert.doesNotMatch(name, /[\s,;:.&(/-]$/, `${lang}: nothing left hanging`);
  }
});

test('the cut falls at the end of a phrase when there is one, otherwise at a word', () => {
  assert.equal(googleName(LONG.es), 'Cable de carga ultrarrápida de 240 W con conector USB tipo C y revestimiento de nailon, compatible con Samsung, Xiaomi, Huawei y Honor');
  assert.equal(googleName(LONG.he), 'מייבש שיער TINSOL, הספק 2400W, טכנולוגיית יונים שליליים, ייבוש מהיר, פעולה שקטה, זרימת אוויר חזקה, מתאים לשימוש בסלון, בבית או במלון');
  assert.equal(googleName('word '.repeat(40)), 'word '.repeat(30).trim());
  // A decimal comma is not the end of a phrase.
  assert.equal(googleName(`${'a'.repeat(100)} 0,25 m ${'b'.repeat(60)}`), `${'a'.repeat(100)} 0,25 m`);
  assert.equal(googleName(`${'a '.repeat(60)}set (1/2/3 ${'x'.repeat(40)})`), `${'a '.repeat(60)}set`);
});

test('a name within the limit is left as it is, and odd input never breaks', () => {
  const exact = 'x'.repeat(GOOGLE_NAME_MAX);
  assert.equal(googleName(exact), exact);
  assert.equal(googleName(`  Cable   USB C.  `), 'Cable USB C.');
  assert.equal(googleName(`${'y'.repeat(GOOGLE_NAME_MAX)} tail`), 'y'.repeat(GOOGLE_NAME_MAX), 'a word that ends right at the limit stays whole');
  assert.equal(googleName('z'.repeat(400)).length, GOOGLE_NAME_MAX);
  const emoji = googleName(`${'z'.repeat(GOOGLE_NAME_MAX - 1)}${'🎁'.repeat(5)}`);
  assert.equal(emoji, 'z'.repeat(GOOGLE_NAME_MAX - 1), 'no half emoji');
  assert.equal(googleName(''), '');
  assert.equal(googleName(undefined as any), '');
});

test('every place that makes Product markup sends the short name; the description keeps the full title', () => {
  const item = { title: LONG.es, url: 'u', price: 1.93, currency: 'EUR' };
  const short = googleName(LONG.es);
  const page = productJsonLd(item) as any;
  assert.equal(page.name, short);
  assert.equal(page.description, LONG.es);
  const group = productGroupJsonLd({ name: 'Compare', description: 'd', url: 'u', products: [item, item] });
  assert.ok(group.hasVariant.every((p) => p.name === short));
  const listing = listingProductsJsonLd('Today', 'u', 'es', 'EUR', [{ id: '1', title: LONG.es, imageUrl: '', price: 1 }]) as any[];
  assert.equal(listing.find((x) => x['@type'] === 'Product').name, short);
});

test('the shopping feed and the page give Google the same name', () => {
  const xml = buildGmcFeedXml('es', [
    { id: '1', title: LONG.es, description: '', price: 1, currency: 'EUR', imageUrl: 'https://x/y.jpg', brand: '', productType: '', googleCategory: '' },
  ]);
  assert.ok(xml.includes(`<g:title>${googleName(LONG.es)}</g:title>`));
});

test('no page writes Product markup by hand, past the limit', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const f = join(dir, n);
      return statSync(f).isDirectory() ? walk(f) : /\.tsx?$/.test(f) ? [f] : [];
    });
  const offenders = ['pages', 'components', 'lib'].flatMap((d) => walk(join(process.cwd(), d)))
    .filter((f) => !f.endsWith(join('lib', 'seo.ts')))
    .filter((f) => /['"]@type['"]\s*:\s*['"]Product['"]/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(offenders, []);
});
