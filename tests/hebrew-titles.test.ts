import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addsNothingNew, cleanGeneratedTitle, getHebrewTitles, getProductsMissingHebrewTitles, namesTheHost, parseGeneratedTitles, withHebrewTitles, wrongHebrewName } from '../lib/hebrew-titles';

test('cleanGeneratedTitle accepts a short natural Hebrew title', () => {
  assert.equal(cleanGeneratedTitle('מטחנת קפה חשמלית', 'garbled source'), 'מטחנת קפה חשמלית');
  assert.equal(cleanGeneratedTitle('TIMEMORE פרנץ׳ פרס', 'garbled source'), 'TIMEMORE פרנץ׳ פרס');
});

test('cleanGeneratedTitle strips wrapping quotes and collapses whitespace', () => {
  assert.equal(cleanGeneratedTitle('"מטחנת  קפה"', 'src'), 'מטחנת קפה');
});

test('cleanGeneratedTitle rejects titles with no Hebrew', () => {
  assert.equal(cleanGeneratedTitle('Electric Coffee Grinder', 'src'), null);
  assert.equal(cleanGeneratedTitle('12345', 'src'), null);
});

test('cleanGeneratedTitle rejects near-copies of the garbled source', () => {
  const src = 'TIMEMORE צרפתי עיתונות עיתונות, מכונת קפה תה';
  assert.equal(cleanGeneratedTitle(src, src), null);
});

test('cleanGeneratedTitle rejects keyword-stuffing length and sizes', () => {
  assert.equal(cleanGeneratedTitle('מטחנת קפה חשמלית מטחנת קפה מטחנת קפה מטחנת קפה מטחנת קפה', 'src'), null);
  assert.equal(cleanGeneratedTitle('מטחנת קפה 48 מ"מ', 'src'), null);
  assert.equal(cleanGeneratedTitle('קפה', 'src'), null); // single word
});

test('parseGeneratedTitles parses a bare JSON array', () => {
  const rows = parseGeneratedTitles('[{"id":"1","title":"מטחנת קפה"}]');
  assert.deepEqual(rows, [{ id: '1', title: 'מטחנת קפה' }]);
});

test('parseGeneratedTitles tolerates ```json fences and prose', () => {
  const text = 'Here you go:\n```json\n[{"id":"1","title":"פרנץ׳ פרס"},{"id":"2","title":"סיר מוקה"}]\n```\nHope this helps!';
  const rows = parseGeneratedTitles(text);
  assert.equal(rows.length, 2);
  assert.equal(rows[1].id, '2');
});

test('parseGeneratedTitles returns [] on garbage', () => {
  assert.deepEqual(parseGeneratedTitles('no json here'), []);
  assert.deepEqual(parseGeneratedTitles('[{"broken":'), []);
  assert.deepEqual(parseGeneratedTitles(''), []);
});

test('parseGeneratedTitles drops entries without an id', () => {
  const rows = parseGeneratedTitles('[{"title":"מטחנת קפה"},{"id":"3","title":"סיר מוקה"}]');
  assert.deepEqual(rows, [{ id: '3', title: 'סיר מוקה' }]);
});

test('a rewrite may not add a brand, model or number the listing did not have', () => {
  const source = 'Ugreen 100w usb סוג c מטען מהיר';
  assert.equal(addsNothingNew('מטען מהיר Ugreen 100W', source), true);
  assert.equal(addsNothingNew('מטען מהיר Anker', source), false);
  assert.equal(addsNothingNew('מטען מהיר 240W', source), false);
});

test('stored rows take the Hebrew override on the Hebrew site only, and survive a failed lookup', async () => {
  const items = [{ productId: '1', title: 'ארוך' }, { productId: '2', title: 'נשאר' }];
  const read = async () => new Map([['1', 'קצר']]);
  assert.deepEqual((await withHebrewTitles('il', items, (i) => i.productId, read)).map((i) => i.title), ['קצר', 'נשאר']);
  assert.equal(await withHebrewTitles('de', items, (i) => i.productId, read), items);
  const down = async (): Promise<Map<string, string>> => { throw new Error('down'); };
  assert.deepEqual(await withHebrewTitles('il', items, (i) => i.productId, down), items);
});

test('the title queue takes visited products first, once each, and works without the copies table', async () => {
  const feed = [{ product_id: '1', title: 'a' }, { product_id: '2', title: 'b' }];
  const sql = (copies: () => unknown[]) => async (s: TemplateStringsArray) =>
    s.join('').includes('FROM product_copies') ? copies() : s.join('').includes('FROM feed_products') ? feed : [];
  const ids = async (c: () => unknown[]) => (await getProductsMissingHebrewTitles(10, sql(c))).map((q) => q.id);
  assert.deepEqual(await ids(() => [{ product_id: '9', title: 'v' }, { product_id: '2', title: 'b' }]), ['9', '2', '1']);
  assert.deepEqual(await ids(() => { throw new Error('no table'); }), ['1', '2']);
});

test('an accessory is not called by the thing it goes with', () => {
  const mat = 'HODRGEAR PaperLite Tyvek Tent Vestibule Mat 35g Ultralight Ground Sheet Tent Foortprint Waterproof Tent Footprint';
  assert.equal(namesTheHost('אוהל HODRGEAR PaperLite', mat), true);
  assert.equal(namesTheHost('מחצלת לאוהל HODRGEAR PaperLite', mat), false);
  assert.equal(namesTheHost('שעון ספורט', 'Silicone Watch Band for Women'), true);
  assert.equal(namesTheHost('כפפות מחממות נטענות', 'USB Rechargeable Heated Gloves Accessory Carbon Fiber Thermal Heating Hand Warmers'), true);
  for (const [he, en] of [
    ['כפפות מחממות', 'Heated Gloves with Battery Case'],
    ['כפפות חורף', 'Winter Gloves Bike Accessories Touch Screen'],
    ['אוהל קמפינג אולטרה-קל', 'Ultralight Camping Tent 1-2 Person with Carry Bag'],
    ['אוזניות TWS אלחוטיות', 'New F9 Bluetooth Headphones 9D Stereo with Charging Case'],
    ['מצלמת אבטחה', 'Security Camera Outdoor WiFi with Night Light'],
    ['מנורת שולחן', 'Desk Lamp LED'],
    ['אוהל', ''],
  ]) assert.equal(namesTheHost(he, en), false, en);
  assert.equal(cleanGeneratedTitle('אוהל HODRGEAR PaperLite', 'src', mat), null);
  assert.equal(cleanGeneratedTitle('מחצלת לאוהל HODRGEAR', 'src', mat), 'מחצלת לאוהל HODRGEAR');
});

test('slang that machine translation writes for a tumbler is refused, a real shot glass is not', () => {
  assert.equal(wrongHebrewName('צעצועי כוסיות מיני'), true);
  assert.equal(wrongHebrewName('סט כוסיות שוט'), false);
  assert.equal(wrongHebrewName('כוס תרמית'), false);
});

test('the names put right by hand reach every page, with or without a database', async () => {
  const names = await getHebrewTitles(['1005010706963195', '1005013255285817', '1005007171289073', '3256806984974321', '1005007038413195', '3256806852098443', '1']);
  assert.deepEqual([...names.values()], ['מחצלת לאוהל HODRGEAR PaperLite', 'צעצועי נחום תקום קטנים', 'רפידות חימום USB לכפפות', 'רפידות חימום USB לכפפות', 'מועך וכף ערבוב לקוקטיילים LMETJMA', 'מועך וכף ערבוב לקוקטיילים LMETJMA']);
});
