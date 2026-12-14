import test from 'node:test';
import assert from 'node:assert/strict';
import { blogPostNativeRegions, getBlogPost, postLanguages } from '../lib/blog';
import { getHreflangTags } from '../lib/seo';

test('a post written in en and he is native only where those are the language', () => {
  const p = getBlogPost('aliexpress-gift-guide-under-30-2026')!;
  assert.deepEqual(postLanguages(p).sort(), ['en', 'he']);
  assert.deepEqual(blogPostNativeRegions(p).sort(), ['eu', 'il', 'uk', 'us']);
});

test('a title-only translation does not count as the post being in that language', () => {
  const full = getBlogPost('best-power-bank-guide-2026')!;
  const p = { ...full, title: { ...full.title, de: 'Titel' }, intro: { ...full.intro, de: 'Einleitung' } };
  assert.ok(!blogPostNativeRegions(p).includes('de'));
});

test('a region-only post is native in its own region', () => {
  assert.deepEqual(blogPostNativeRegions(getBlogPost('ringlicht-mit-stativ-vergleich')!), ['de']);
});

test('hreflang alternates can be limited to native regions', () => {
  const tags = getHreflangTags('us', '/blog/x', ['eu', 'us', 'uk', 'il']);
  const langs = tags.filter((t) => t.rel === 'alternate').map((t) => t.hrefLang);
  assert.ok(!langs.includes('de') && !langs.includes('fr'));
  assert.ok(langs.includes('x-default') && langs.includes('he'));
  assert.equal(getHreflangTags('us', '/x').filter((t) => t.rel === 'alternate').length, 10);
});
