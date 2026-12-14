import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blogPostNativeRegions, blogPosts, getBlogPost } from '../lib/blog';
import { fitsPicks, inLanguage } from '../lib/blog-page';
import { guideWarmPaths } from '../lib/prewarm';

test('a guide page carries one language, with English only where that language is missing', () => {
  const post = getBlogPost('aliexpress-valentines-gifts-2027')!;
  const de = inLanguage(post, 'de');
  assert.deepEqual(Object.keys(de.title), ['de']);
  assert.equal(de.sections[0].body.de, post.sections[0].body.de);
  assert.deepEqual(de.heroImage && Object.keys(de.heroImage).sort(), Object.keys(post.heroImage!).sort());
  assert.deepEqual(Object.keys(inLanguage(getBlogPost('home-bar-starter-kit')!, 'ru').intro), ['en']);
  assert.ok(JSON.stringify(de).length < JSON.stringify(post).length / 4);
});

test('saved listings are dropped once the guide recommends something else', () => {
  const post = getBlogPost('home-bar-starter-kit')!;
  const saved = (names: string[]) => ({ pickProducts: names.map((pickKey) => ({ pickKey })), cheapest: {} });
  assert.equal(fitsPicks(saved([post.relatedProducts[0].name]), post), true);
  assert.equal(fitsPicks(saved([post.relatedProducts[0].name, 'Gone']), post), false);
  assert.equal(fitsPicks(saved([]), post), false);
  assert.equal(fitsPicks(undefined, post), false);
});

test('the warm-up reaches every guide in its own language within a day', async () => {
  const seen = new Set<string>();
  for (let i = 0; i < 96; i++) for (const p of await guideWarmPaths(Date.UTC(2026, 11, 15) + i * 15 * 60_000)) seen.add(p);
  assert.equal(seen.size, blogPosts.reduce((n, p) => n + blogPostNativeRegions(p).length, 0));
});

test('blog pages are static, so no visit waits for AliExpress', () => {
  for (const f of ['pages/[region]/blog/index.tsx', 'pages/[region]/blog/[slug].tsx']) {
    const src = readFileSync(f, 'utf8');
    assert.match(src, /getStaticProps/);
    assert.doesNotMatch(src, /getServerSideProps/);
  }
});

test('the footer does not pull page copy into every page', () => {
  assert.doesNotMatch(readFileSync('components/Footer.tsx', 'utf8'), /lib\/(gifts|winter|popcorn-copy|desk-robot-copy)'/);
});
