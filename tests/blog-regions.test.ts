import test from 'node:test';
import assert from 'node:assert/strict';
import { blogPosts, getBlogPostsForRegion, isBlogPostInRegion } from '../lib/blog';
import { getRegion } from '../lib/regions';

test('a region-restricted post is published only in its own region', () => {
  const restricted = blogPosts.filter((p) => p.regions?.length);
  assert.ok(restricted.length > 0, 'expected at least one region-restricted post');

  for (const post of restricted) {
    for (const region of post.regions!) {
      assert.ok(isBlogPostInRegion(post.slug, region), `${post.slug} should publish in ${region}`);
    }
    // Anywhere else it must 404, not render a page about another country's rules.
    for (const other of ['eu', 'us', 'de', 'fr']) {
      if (post.regions!.includes(other)) continue;
      assert.equal(isBlogPostInRegion(post.slug, other), false, `${post.slug} must not publish in ${other}`);
    }
  }
});

test('unrestricted posts publish everywhere', () => {
  const open = blogPosts.filter((p) => !p.regions);
  assert.ok(open.length > 0);
  for (const region of ['il', 'eu', 'us', 'ru']) {
    const slugs = getBlogPostsForRegion(region).map((p) => p.slug);
    for (const post of open) {
      assert.ok(slugs.includes(post.slug), `${post.slug} missing from ${region}`);
    }
  }
});

test('getBlogPostsForRegion returns newest first', () => {
  const dates = getBlogPostsForRegion('il').map((p) => new Date(p.publishDate).getTime());
  assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
});

test('an unknown slug is not in any region', () => {
  assert.equal(isBlogPostInRegion('does-not-exist', 'il'), false);
});

test('every post has the Hebrew and English fields the /il and /eu pages read', () => {
  // t() falls back to en, so a missing he silently ships English to the Hebrew
  // audience — the one that actually visits. Fail loudly instead.
  for (const post of blogPosts.filter((p) => !p.regions)) {
    for (const field of ['title', 'metaDesc', 'intro'] as const) {
      assert.ok(post[field].he?.trim(), `${post.slug}: ${field} missing he`);
      assert.ok(post[field].en?.trim(), `${post.slug}: ${field} missing en`);
    }
    assert.ok(post.sections.length > 0, `${post.slug}: no sections`);
    for (const s of post.sections) {
      assert.ok(s.heading.he?.trim() && s.body.he?.trim(), `${post.slug}: a section is missing he`);
    }
    for (const f of post.faq) {
      assert.ok(f.q.he?.trim() && f.a.he?.trim(), `${post.slug}: an faq entry is missing he`);
    }
  }
});

test('slugs are unique', () => {
  const slugs = blogPosts.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
});

test('a region-only post is complete in the language of every region it runs in', () => {
  // t() falls back to en, so a gap would put English paragraphs on a German page.
  const has = (o: any, lang: string) => !!o?.[lang]?.trim();
  for (const post of blogPosts.filter((p) => p.regions)) {
    for (const lang of new Set(post.regions!.map((r) => getRegion(r).lang))) {
      const where = `${post.slug} (${lang})`;
      for (const field of ['title', 'metaDesc', 'intro'] as const) assert.ok(has(post[field], lang), `${where}: ${field}`);
      for (const s of post.sections) assert.ok(has(s.heading, lang) && has(s.body, lang), `${where}: section`);
      for (const f of post.faq) assert.ok(has(f.q, lang) && has(f.a, lang), `${where}: faq`);
      if (post.heroImage) assert.ok(has(post.heroImage.alt, lang), `${where}: hero alt`);
      for (const c of post.comparison?.picks || []) {
        const texts = [c.badge, c.price, c.verdict, ...c.specs, ...c.reviews.praise, ...c.reviews.complaints, ...(c.reviews.quote ? [c.reviews.quote] : [])];
        assert.ok(texts.every((x) => has(x, lang)), `${where}: comparison ${c.productId}`);
        assert.equal(c.specs.length, post.comparison!.specLabels.length, `${where}: spec count ${c.productId}`);
        assert.ok(c.reviews.positive <= c.reviews.sampled, `${where}: positive > sampled`);
        if (c.reviews.histogram) assert.equal(c.reviews.histogram.reduce((x, y) => x + y, 0), c.reviews.ratingCount, `${where}: histogram sum ${c.productId}`);
        assert.ok(post.relatedProducts.some((p) => p.name === c.pick && p.productId === c.productId), `${where}: ${c.pick} has no bound pick`);
      }
      for (const l of post.comparison?.specLabels || []) assert.ok(has(l, lang), `${where}: spec label`);
    }
  }
});
