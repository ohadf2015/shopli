import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGIONS, type RegionCode } from '../lib/regions';
import { getSeoHead, SITE_URL } from '../lib/seo';
import { SHARE_COPY, SHARE_SIZE, shareImageFile } from '../lib/share-image';

const tags = (region: string, image?: string) =>
  Object.fromEntries(getSeoHead({ region: region as RegionCode, path: '/about', image }).meta.map((m) => [m.property || m.name || m.rel, m.content]));

test('a page without its own image shares the one in its language, with its size and alt text', () => {
  const files = { il: 'og-default-he.png', eu: 'og-default.png', us: 'og-default.png', uk: 'og-default.png', fr: 'og-default-fr.png', de: 'og-default-de.png', es: 'og-default-es.png', it: 'og-default-it.png', ru: 'og-default-ru.png' };
  assert.deepEqual(Object.keys(files).sort(), Object.keys(REGIONS).sort());
  for (const [region, file] of Object.entries(files)) {
    const t = tags(region);
    assert.equal(t['og:image'], `${SITE_URL}/${file}`);
    assert.equal(t['twitter:image'], t['og:image']);
    assert.equal(t['twitter:card'], 'summary_large_image');
    assert.deepEqual([t['og:image:width'], t['og:image:height']], ['1200', '630']);
    assert.ok(t['og:image:alt'].includes(SHARE_COPY[REGIONS[region].lang].line), region);
    assert.equal(t['twitter:image:alt'], t['og:image:alt']);
  }
});

test('a page with its own image keeps it, without the size or alt text of the default one', () => {
  const own = 'https://ae01.alicdn.com/kf/a.jpg';
  const t = tags('fr', own);
  assert.equal(t['og:image'], own);
  assert.equal(t['twitter:image'], own);
  for (const k of ['og:image:width', 'og:image:height', 'og:image:alt', 'twitter:image:alt']) assert.ok(!(k in t), k);
});

test('an English page under another region can name the English image', () => {
  const t = tags('il', `${SITE_URL}/og-default.png`);
  assert.match(t['og:image:alt'], /AliExpress prices, recorded every day/);
});

test('every language has its image file at the size the tags give', () => {
  for (const lang of Object.keys(SHARE_COPY) as Array<keyof typeof SHARE_COPY>) {
    const png = readFileSync(`public/${shareImageFile(lang)}`);
    assert.equal(png.toString('latin1', 1, 4), 'PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [SHARE_SIZE.width, SHARE_SIZE.height], lang);
  }
});
