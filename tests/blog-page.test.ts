import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blogPostNativeRegions, blogPosts, getBlogPost } from '../lib/blog';
import { bestForPick, fitsPicks, inLanguage, picksSignature } from '../lib/blog-page';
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
  const saved = { pickProducts: [{}], cheapest: {}, picks: picksSignature(post) };
  assert.equal(fitsPicks(saved, post), true);
  assert.equal(fitsPicks({ ...saved, pickProducts: [] }, post), false);
  const [first, ...rest] = post.relatedProducts;
  assert.equal(fitsPicks(saved, { ...post, relatedProducts: [{ ...first, titleExcludes: ['toy'] }, ...rest] }), false);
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

test('a pick shows the product itself with a sales record, or nothing', () => {
  const listing = (title: string, over = {}) => ({ title, price: 20, currency: 'USD', rating: 96, volume: 500, ...over });
  const pick = { name: 'P20i', keyword: 'P20i', titleIncludes: ['P20i'] };
  const real = listing('Anker Soundcore P20i Wireless Earbuds');
  assert.equal(bestForPick([listing('Portable Case Compatible with Anker Soundcore P20i Earbuds'), real], pick, 'us'), real);
  assert.equal(bestForPick([listing('Portable Case Compatible with Anker Soundcore P20i Earbuds')], pick, 'us'), null);
  assert.equal(bestForPick([listing('Soundcore P20i', { volume: 0, rating: 0 })], pick, 'us'), null);
  const plug = { name: 'Plug', keyword: 'smart plug', titleIncludes: ['smart plug'], plug: true };
  assert.equal(bestForPick([listing('Tuya UK Smart Plug')], plug, 'us'), null);
  assert.ok(bestForPick([listing('Tuya UK Smart Plug')], plug, 'uk'));
  const strict = { name: 'Find My tracker', keyword: 'find my', titleIncludes: ['Find My'], minOrders: 1000 };
  assert.equal(bestForPick([listing('Wallet Tracker Find My', { volume: 313 })], strict, 'eu'), null);
  assert.ok(bestForPick([listing('UGREEN Find My Tag', { volume: 1500 })], strict, 'eu'));
});
