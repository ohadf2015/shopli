import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { outHref, isTrackedExit, aliexpressItemId, railBuyHref } from '../lib/out-link';

/**
 * Every outbound AliExpress link must be credited to us. A page may only send a
 * shopper to AliExpress through /api/go, and /api/go only ever redirects to an
 * s.click promotion link or asks the API for one by item id.
 */

const ROOT = process.cwd();

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(tsx|ts)$/.test(name)) out.push(full);
  }
  return out;
}

const SOURCES = [...walk(join(ROOT, 'components')), ...walk(join(ROOT, 'pages'))].filter(
  (f) => !f.includes(`${join('pages', 'api')}`)
);

test('plain item URLs leave as /api/go?id= so a promotion link is issued at click time', () => {
  assert.equal(outHref('https://www.aliexpress.com/item/1005007001234567.html'), '/api/go?id=1005007001234567');
  assert.equal(outHref('https://www.aliexpress.com/item/1005007001234567.html?aff_fcid=shopli'), '/api/go?id=1005007001234567');
  assert.equal(outHref('https://he.aliexpress.com/item/1005007001234567.html?spm=x'), '/api/go?id=1005007001234567');
});

test('promotion links pass through /api/go unchanged', () => {
  const link = 'https://s.click.aliexpress.com/e/_oAbC123';
  assert.equal(outHref(link), `/api/go?u=${encodeURIComponent(link)}`);
  assert.ok(isTrackedExit(link));
  assert.ok(!isTrackedExit('https://www.aliexpress.com/item/1.html?aff_fcid=shopli'));
  assert.equal(aliexpressItemId('https://www.aliexpress.com/item/1005007001234567.html'), '1005007001234567');
  assert.equal(aliexpressItemId('https://evil.com/item/1005007001234567.html'), null);
});

test('no page or component renders an AliExpress link that skips /api/go', () => {
  const offenders: string[] = [];
  for (const file of SOURCES) {
    const src = readFileSync(file, 'utf8');
    const rel = relative(ROOT, file);
    // Hard-coded AliExpress destinations in markup.
    for (const m of src.matchAll(/href=["'{`][^\n]*?(?:www\.|[a-z]{2}\.)?aliexpress\.com\/(?:item|w|store|af)/g)) {
      offenders.push(`${rel}: ${m[0].slice(0, 120)}`);
    }
    // An affiliate link rendered straight into href without our redirect.
    for (const m of src.matchAll(/href=\{([^}]*affiliateLink[^}]*)\}/g)) {
      if (!/outHref\(|trackedBuyLink\(|basketHref\(/.test(m[1])) offenders.push(`${rel}: href={${m[1].trim().slice(0, 100)}}`);
    }
  }
  assert.deepEqual(offenders, [], `untracked AliExpress exits:\n${offenders.join('\n')}`);
});

test('/api/go never redirects to an AliExpress item page it has not tried to convert', () => {
  const src = readFileSync(join(ROOT, 'pages/api/go.ts'), 'utf8');
  assert.match(src, /isTrackedExit\(target\)/);
  assert.match(src, /generatePromotionLinks\(\[itemId\]\)/);
  assert.doesNotMatch(src, /redirect\(302, `https:\/\/www\.aliexpress\.com\/item/);
});

test('no code hand-writes aff_fcid or a placeholder tracking id', () => {
  const files = [...walk(join(ROOT, 'lib')), ...walk(join(ROOT, 'components')), ...walk(join(ROOT, 'pages'))];
  const offenders: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    const rel = relative(ROOT, file);
    if (/aff_fcid=\$\{/.test(src)) offenders.push(`${rel}: builds aff_fcid by hand`);
    if (/TRACKING_ID\s*\|\|\s*['"][^'"]+['"]/.test(src)) offenders.push(`${rel}: falls back to a literal tracking id`);
    if (/affiliateLink:\s*['"]#['"]/.test(src)) offenders.push(`${rel}: '#' placeholder affiliate link`);
  }
  assert.deepEqual(offenders, [], offenders.join('\n'));
});

test('home deal cards carry a direct buy button through /api/go', () => {
  assert.equal(railBuyHref('1005007001234567', 'il'), '/api/go?id=1005007001234567&region=il');
  const home = readFileSync(join(ROOT, 'pages/[region]/index.tsx'), 'utf8');
  assert.match(home, /<RailCard[^>]*\bbuy\b/);
  const card = readFileSync(join(ROOT, 'components/RailCard.tsx'), 'utf8');
  assert.match(card, /href=\{railBuyHref\(/);
  assert.match(card, /rel="nofollow sponsored noopener"/);
});
