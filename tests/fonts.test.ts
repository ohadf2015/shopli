import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FIRST_FONTS, MALL_FONT, MALL_FONT_FILE } from '../lib/fonts';

const root = process.cwd();
const read = (f: string) => readFileSync(join(root, f), 'utf8');
const site = read('styles/fonts.css');
const mall = read('components/mall/curtain.module.css');
const faces = [...(site + mall).matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1]);
const of = (family: string) => faces.filter((f) => f.includes(`font-family: '${family}'`));

test('a build downloads no font', () => {
  const walk = (dir: string): string[] =>
    readdirSync(join(root, dir)).flatMap((n) => (statSync(join(root, dir, n)).isDirectory() ? walk(`${dir}/${n}`) : [`${dir}/${n}`]));
  for (const f of ['pages', 'components', 'lib', 'styles'].flatMap(walk).filter((f) => /\.(tsx?|jsx?|css)$/.test(f)))
    assert.doesNotMatch(read(f), /next\/font\/google|fonts\.(googleapis|gstatic)\.com/, f);
});

test('every font file is there, is used, and its name changes with its content', () => {
  const named = new Set(faces.flatMap((f) => f.match(/\/fonts\/[^']+/) ?? []));
  const kept = readdirSync(join(root, 'public/fonts')).filter((f) => f.endsWith('.woff2'));
  assert.deepEqual([...named].sort(), kept.map((f) => `/fonts/${f}`).sort());
  for (const f of kept)
    assert.equal(f.split('.')[1], createHash('sha256').update(readFileSync(join(root, 'public/fonts', f))).digest('hex').slice(0, 8), f);
  for (const f of [...FIRST_FONTS, MALL_FONT_FILE]) assert.ok(named.has(f), f);
});

test('each font has its weights, its Hebrew where the site needs it, a sized fallback and its licence', () => {
  const weights: Record<string, number[]> = { Assistant: [400, 600, 700, 800], 'Space Grotesk': [500, 700], 'Space Mono': [400, 700], 'Hanken Grotesk': [400, 600, 700] };
  const licence = read('public/fonts/OFL.txt');
  for (const [family, list] of Object.entries(weights)) {
    assert.deepEqual([...new Set(of(family).map((f) => Number(f.match(/font-weight: (\d+)/)![1])))].sort(), list, family);
    for (const f of of(family)) assert.match(f, /font-display: swap/, family);
    assert.match(of(`${family} Fallback`).join(), /src: local\('Arial'\).*size-adjust/, family);
    assert.ok((site + MALL_FONT).includes(`'${family}', '${family} Fallback'`), family);
    assert.ok(licence.includes(`\n${family}\n`) || licence.startsWith(`${family}\n`), family);
  }
  assert.equal(of('Assistant').filter((f) => f.includes('U+0590-05FF')).length, 4);
  assert.match(licence, /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.ok(existsSync(join(root, 'public/fonts/OFL.txt')));
});
