import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aliexpressIdFromInput, searchText } from '../lib/ae-link';
import { parseProductRef } from '../lib/agent';

test('full item URLs on any AliExpress host', () => {
  assert.equal(aliexpressIdFromInput('https://www.aliexpress.com/item/1005006678116483.html?spm=a2g0o'), '1005006678116483');
  assert.equal(aliexpressIdFromInput('https://he.aliexpress.com/item/1005006678116483.html'), '1005006678116483');
  assert.equal(aliexpressIdFromInput('aliexpress.us/item/3256809322622768.html'), '3256809322622768');
  assert.equal(aliexpressIdFromInput('https://m.aliexpress.com/item/1005006678116483.html'), '1005006678116483');
});

test('bare product id', () => {
  assert.equal(aliexpressIdFromInput(' 1005006678116483 '), '1005006678116483');
});

test('ordinary searches and other sites are left alone', () => {
  assert.equal(aliexpressIdFromInput('wireless earbuds'), null);
  assert.equal(aliexpressIdFromInput('2024'), null);
  assert.equal(aliexpressIdFromInput('https://www.temu.com/item/1005006678116483.html'), null);
  assert.equal(aliexpressIdFromInput('https://evil-aliexpress.com.example.org/item/1005006678116483.html'), null);
  assert.equal(aliexpressIdFromInput('https://a.aliexpress.com/_mKxyz'), null);
  assert.equal(aliexpressIdFromInput(''), null);
});

test('text shared from the AliExpress app is searched by the product name in it', () => {
  for (const [shared, name] of [
    ['i just found this on aliexpress: satoru gojo laptop accessories ', 'satoru gojo laptop accessories'],
    ['I just found this on AliExpress: Mini lamp https://a.aliexpress.com/_abc', 'Mini lamp'],
    ['מצאתי את זה באליאקספרס: מנורה קטנה', 'מנורה קטנה'],
    ['US $4.99 | Mini lamp https://a.aliexpress.com/_abc', 'Mini lamp'],
    ['10,27€ | Mini lamp', 'Mini lamp'],
    ['US $4.99 53%OFF | Mini lamp', 'Mini lamp'],
    ['4,99 € -53 % | Mini lamp', 'Mini lamp'],
    ['₪ 19.90 | מנורה קטנה', 'מנורה קטנה'],
    ['R$ 27,90 | Luminária pequena', 'Luminária pequena'],
    ['Acabei de encontrar isso no AliExpress: R$27,90 53% OFF | Luminária pequena https://a.aliexpress.com/_abc', 'Luminária pequena'],
    ['Ich habe gerade dies auf AliExpress gefunden: Mini-Lampe', 'Mini-Lampe'],
    ['I just found this on AliExpress: US $4.99 53%OFF | Mini lamp a.aliexpress.com/_abc', 'Mini lamp'],
    ['https://a.aliexpress.com/_abc', ''],
  ]) assert.equal(searchText(shared), name);
});

test('an ordinary search is left as typed', () => {
  for (const q of ['aliexpress coupons', 'usb c cable: 2m', 'lamp | shade', 'אוזניות', 'iphone 15 case', '3d paint marker', 'led 12 | strip', '12 | strip', 'aliexpress lamp warm: 2m'])
    assert.equal(searchText(q), q);
});

test('a short link is found inside shared text, with or without https', () => {
  for (const s of ['Look: https://a.aliexpress.com/_abc', 'Look a.aliexpress.com/_abc'])
    assert.deepEqual(parseProductRef(s), { shortUrl: 'https://a.aliexpress.com/_abc' });
  assert.equal(parseProductRef('i just found this on aliexpress: mini lamp'), null);
});

test('a very long text costs no time to read', () => {
  for (const long of ['a.'.repeat(8000), 'a-'.repeat(8000), 'aliexpress.'.repeat(1500), '1'.repeat(16000), 'www.'.repeat(4000), '$1 '.repeat(5000), ' '.repeat(8000) + 'x']) {
    const at = performance.now();
    searchText(long);
    parseProductRef(long.slice(0, 2048));
    assert.ok(performance.now() - at < 200, long.slice(0, 12));
  }
});
