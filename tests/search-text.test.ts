import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, editDistance, foldWords, searchIndex, stem, type SearchDoc } from '../lib/search-text';

const good = { rating: 96, volume: 5000 };
const find = (titles: Array<string | SearchDoc>, q: string, opts = {}) =>
  searchIndex(buildIndex(titles.map((t) => (typeof t === 'string' ? { title: t, ...good } : t))), q, opts).map((m) => m.doc.title);

const EN = [
  '5.5L Air Fryer Oven Digital Touch Screen Oil Free',
  'Silicone Air Fryer Liners Reusable Pot Basket',
  'USB Heated Gloves Winter Touchscreen Motorcycle for Men Women',
  'Heated Vest USB 9 Zones Winter Jacket',
  'Type C Cable for Samsung Power Bank Charger',
  'Power Bank 20000mAh Portable Charger',
  'Sunglasses Case Hard Shell Box',
  'Polarized Retro Sunglasses Men Driving',
  'TWS Wireless Earbuds Bluetooth 5.3 Headphones',
  'Robot Vacuum Cleaner Smart Mop',
];

test('typing slips still find the product', () => {
  for (const [q, want] of [
    ['airfryr', EN[0]],
    ['air fryr', EN[0]],
    ['heatd gloves', EN[2]],
    ['wireles earbods', EN[8]],
    ['sunglases', EN[7]],
    ['vaccum cleaner', EN[9]],
    ['pwoer bank', EN[5]],
  ]) {
    assert.equal(find(EN, q)[0], want, q);
  }
});

test('word order, plurals and a half-typed last word do not matter', () => {
  for (const [q, want] of [
    ['gloves heated', EN[2]],
    ['heated glove', EN[2]],
    ['heated glo', EN[2]],
    ['heated g', EN[2]],
    ['power banks', EN[5]],
    ['robot vac', EN[9]],
    ['blueto', EN[8]],
    ['airfryer', EN[0]],
    ['head phones', EN[8]],
  ]) {
    assert.equal(find(EN, q)[0], want, q);
  }
});

test('every word has to match, and a short known word is not stretched into another', () => {
  assert.deepEqual(find(EN, 'heated sunglasses'), []);
  assert.deepEqual(find(['Cake Mold Silicone', 'Phone Case Clear'], 'case'), ['Phone Case Clear']);
  assert.deepEqual(find(EN, 'qqqq'), []);
  assert.deepEqual(find(EN, ' '), []);
  assert.deepEqual(find(['Women Leather Gloves Winter'], 'leopard leather gloves'), []);
  assert.equal(find(['Women Leather Gloves Winter'], 'leopard leather gloves', { loose: true }).length, 1);
});

test('the product comes before its cable or case, whatever their sales', () => {
  const docs = [
    { title: EN[4], rating: 99, volume: 90000 },
    { title: EN[5], rating: 95, volume: 1200 },
    { title: EN[6], rating: 99, volume: 90000 },
    { title: EN[7], rating: 95, volume: 1200 },
  ];
  assert.deepEqual(find(docs, 'power bank'), [EN[5], EN[4]]);
  assert.deepEqual(find(docs, 'sunglasses'), [EN[7], EN[6]]);
  assert.equal(find(docs, 'sunglasses case')[0], EN[6], 'asking for the case gets the case');
  assert.deepEqual(find(['Чехол для беспроводных наушников', 'Беспроводные наушники TWS'], 'наушники')[0], 'Беспроводные наушники TWS');
  assert.equal(find(['כיסוי סיליקון לאוזניות', 'אוזניות אלחוטיות בלוטות'], 'אוזניות')[0], 'אוזניות אלחוטיות בלוטות');
  assert.equal(find(['Housse pour écouteurs sans fil', 'Écouteurs sans fil Bluetooth'], 'ecouteurs')[0], 'Écouteurs sans fil Bluetooth');
});

test('between equal matches the better rated, then the more ordered one leads', () => {
  const docs = [
    { title: 'LED Desk Lamp Black', rating: 95, volume: 2000 },
    { title: 'LED Desk Lamp White', rating: 95, volume: 9000 },
    { title: 'LED Desk Lamp Grey', rating: 91, volume: 50000 },
  ];
  assert.deepEqual(find(docs, 'desk lamp'), ['LED Desk Lamp White', 'LED Desk Lamp Black', 'LED Desk Lamp Grey']);
});

test('Hebrew: plural, prefixed letter, missing letter, half a word', () => {
  const he = ['כפפות מחוממות נטענות לחורף', 'מנורת לילה לחדר ילדים', 'מטען נייד 20000 מיליאמפר'];
  for (const q of ['כפפות', 'הכפפות', 'כפפה', 'כפפת', 'כפפות מחוממ', 'מחוממות כפפות', 'כפפות מחממות']) assert.equal(find(he, q)[0], he[0], q);
  assert.equal(find(he, 'מנורה')[0], he[1]);
  assert.equal(find(he, 'מטען ני')[0], he[2]);
});

test('Russian, German, French and Spanish', () => {
  const ru = ['Перчатки с подогревом зимние', 'Рюкзак для ноутбука', 'Чёрный зонт автоматический'];
  for (const q of ['перчатка', 'перчатки', 'перчатк', 'печатки с подогревом', 'ПЕРЧАТКИ']) assert.equal(find(ru, q)[0], ru[0], q);
  assert.equal(find(ru, 'черный зонт')[0], ru[2]);
  const de = ['Wiederaufladbarer Handwärmer USB', 'Beheizbare Handschuhe Winter', 'Bluetooth-Kopfhörer kabellos'];
  for (const q of ['handwarmer', 'Handwärmer', 'handwaermer', 'Handwärmr']) assert.equal(find(de, q)[0], de[0], q);
  for (const q of ['handschuh', 'handschuhe', 'handshuhe']) assert.equal(find(de, q)[0], de[1], q);
  assert.equal(find(de, 'kopfhorer')[0], de[2]);
  assert.equal(find(['Écharpe chauffante USB'], 'echarpe')[0], 'Écharpe chauffante USB');
  assert.equal(find(['Cámara de vigilancia WiFi'], 'camara vigilanca')[0], 'Cámara de vigilancia WiFi');
});

test('a title is also found by its other names, behind a title that says it', () => {
  const docs = [
    { title: 'מטען נייד', also: 'Power Bank 20000mAh', ...good },
    { title: 'Power Bank דק', ...good },
  ];
  assert.deepEqual(find(docs, 'power bank'), ['Power Bank דק', 'מטען נייד']);
});

test('word helpers', () => {
  assert.deepEqual(foldWords("Women's Écharpe, USB-C 5W ß"), ['womens', 'echarpe', 'usb', '5w', 'ss']);
  assert.equal(stem('batteries'), 'battery');
  assert.equal(stem('dress'), 'dress');
  assert.equal(editDistance('heatd', 'heated', 1), 1);
  assert.equal(editDistance('pwoer', 'power', 1), 1);
  assert.equal(editDistance('wirles', 'wireless', 1, true), 1);
  assert.equal(editDistance('lamp', 'table', 1), 2);
});

test('5,000 products answer in a few milliseconds', () => {
  const docs = Array.from({ length: 5000 }, (_, i) => ({ title: `${EN[i % EN.length]} Model${i} Type${i % 977}`, ...good }));
  const ix = buildIndex(docs);
  searchIndex(ix, 'warm up');
  const t = performance.now();
  for (const q of ['airfryr', 'heatd gloves', 'power bank 20000mah', 'wirles earb']) searchIndex(ix, q);
  assert.ok((performance.now() - t) / 4 < 100);
});

test('"set" never stands in for the thing searched for, and both Hebrew spellings of Bluetooth meet', () => {
  const ix = buildIndex([{ title: '4pcs set Mini Garden Pots' }, { title: 'Winter Gloves Hat Scarf Set' }, { title: "אוזניות בלוטות' מתקפלות" }]);
  assert.deepEqual(searchIndex(ix, 'garden gloves set', { loose: true }), []);
  assert.equal(searchIndex(ix, 'אוזניות בלוטוס').length, 1);
  assert.equal(searchIndex(ix, 'garden pots kit', { loose: true }).length, 1);
});

test('a category finds what no title says, after everything whose title does', () => {
  const docs: SearchDoc[] = [
    { title: 'Clear Silicone Cover for iPhone 17', kind: 'Phones & Telecommunications > Phone Cases', ...good, volume: 90000 },
    { title: 'Smart Phone Android 8GB', kind: 'Phones & Telecommunications > Cellphones', ...good, volume: 100 },
    { title: 'Pearl Drop Studs', kind: 'Jewelry & Accessories > Earrings', ...good },
    { title: 'Black Hoodie Oversized', kind: "Men's Clothing > Hoodies", category: "Men's Clothing", ...good, volume: 10 },
    { title: 'Zip Sweatshirt Fleece', kind: "Men's Clothing > Hoodies", category: "Men's Clothing", ...good, volume: 90000 },
  ];
  assert.equal(find(docs, 'phone')[0], docs[1].title);
  assert.equal(find(docs, 'phone case')[0], docs[0].title);
  assert.deepEqual(find(docs, 'hoodie'), [docs[3].title, docs[4].title]);
  assert.deepEqual(find(docs, 'earrings'), [docs[2].title]);
  assert.deepEqual(searchIndex(buildIndex(docs), 'hoodie').map((m) => m.byKind), [false, true]);
  assert.deepEqual(find([{ title: 'סיר מוקה', kind: 'בית וגן > כלי מטבח', ...good }], 'כלי מטבח'), ['סיר מוקה']);
  assert.deepEqual(find([{ title: 'Moka Kanne', kind: 'Heim und Garten > Küche', ...good }], 'küche'), ['Moka Kanne']);
});
