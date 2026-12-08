import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { blogHeroSrcSet } from '../lib/img';
import { blogPosts as BLOG_POSTS } from '../lib/blog';

test('blog hero srcset tops out at the real width', () => {
  assert.equal(blogHeroSrcSet('/blog/a.jpg', 1600), '/blog/a-640.webp 640w, /blog/a-1024.webp 1024w, /blog/a-1600.webp 1600w');
  assert.equal(blogHeroSrcSet('/blog/a.jpg', 1344), '/blog/a-640.webp 640w, /blog/a-1024.webp 1024w, /blog/a-1344.webp 1344w');
  assert.equal(blogHeroSrcSet('/blog/a.png', 1600), '');
});

test('every blog hero has its WebP copies and stays under 200 KB as JPG', () => {
  for (const p of BLOG_POSTS) {
    if (!p.heroImage) continue;
    const jpg = join(process.cwd(), 'public', p.heroImage.src);
    assert.ok(existsSync(jpg), `${p.heroImage.src} missing`);
    assert.ok(statSync(jpg).size < 200_000, `${p.heroImage.src} is ${statSync(jpg).size} B`);
    for (const entry of blogHeroSrcSet(p.heroImage.src, p.heroImage.width).split(', ')) {
      const file = join(process.cwd(), 'public', entry.split(' ')[0]);
      assert.ok(existsSync(file), `${entry} missing`);
    }
  }
});
