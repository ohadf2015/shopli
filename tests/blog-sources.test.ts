import test from 'node:test';
import assert from 'node:assert/strict';
import { blogPosts } from '../lib/blog';

const only = process.env.POST;
const sourced = blogPosts.filter((p) => p.sources && (!only || p.slug === only));
const cites = (s: string) => [...s.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Guides whose text is being graded in Growth Radar until January 2027, so they stay as published. */
const UNSOURCED = new Set([
  'aliexpress-black-friday-real-deals-2026', 'aliexpress-gift-guide-under-30-2026', 'aliexpress-stocking-stuffers-under-20',
  'aliexpress-valentines-gifts-2027', 'best-usb-podcast-microphone-aliexpress', 'camara-vigilancia-wifi-comparativa',
  'chauffe-mains-rechargeable-comparatif', 'christmas-fairy-lights-aliexpress-compared', 'cleansing-face-masks-guide',
  'gua-sha-face-sculpting-tools-compared', 'mechonat-gilu-aliexpress-hashvaa', 'ringlicht-mit-stativ-vergleich',
  'spazzola-aria-calda-confronto', 'termokruzhka-sravnenie',
]);

test('every guide names its sources', () => {
  for (const p of blogPosts) if (!UNSOURCED.has(p.slug) && (!only || p.slug === only)) assert.ok(p.sources, `${p.slug}: no sources`);
});

test('sources come from at least three publishers and every one is cited', () => {
  for (const p of sourced) {
    const list = p.sources!;
    assert.ok(list.length >= 4, `${p.slug}: ${list.length} sources`);
    assert.ok(new Set(list.map((s) => new URL(s.url).hostname.replace(/^www\./, ''))).size >= 3, `${p.slug}: fewer than three sites`);
    for (const s of list) assert.ok(s.url.startsWith('https://') && s.title.trim() && s.publisher.trim(), `${p.slug}: ${s.url}`);
    for (const lang of ['en', 'he']) {
      const used = new Set(p.sections.flatMap((s) => cites(s.body[lang])));
      assert.deepEqual([...used].sort((a, b) => a - b), list.map((_, i) => i + 1), `${p.slug} (${lang}): cited numbers`);
      const outside = [p.title, p.metaDesc, p.intro, ...p.sections.map((s) => s.heading), ...p.faq.flatMap((f) => [f.q, f.a])];
      assert.ok(outside.every((o) => !cites(o[lang]).length), `${p.slug} (${lang}): citation outside a section body`);
    }
  }
});

test('a sourced guide is worth reading and claims no test we did not run', () => {
  for (const p of sourced) {
    for (const lang of ['en', 'he']) {
      const prose = [p.intro, ...p.sections.map((s) => s.body), ...p.faq.map((f) => f.a)].map((o) => o[lang]).join(' ');
      assert.ok(words(prose) >= (lang === 'en' ? 600 : 450), `${p.slug} (${lang}): ${words(prose)} words`);
      const all = prose + [p.title, p.metaDesc].map((o) => ` ${o[lang]}`).join('');
      assert.doesNotMatch(all, /\bwe(['’]ve| have)? (tested|tried|used)\b|hands[- ]on|בדקנו \d+ (אוזניות|דגמים|מוצרים)|→|·/i, `${p.slug} (${lang})`);
      assert.ok(p.metaDesc[lang].length <= 165, `${p.slug} (${lang}): meta description ${p.metaDesc[lang].length}`);
    }
    // A section with a typed price has to say when it was read: the cards show live ones.
    for (const o of [...p.sections.map((s) => s.body), ...p.faq.map((f) => f.a)]) {
      if (/[$€£₪]\s?\d/.test(o.en)) assert.match(o.en, /\b(January|February|March|April|May|June|July|August|September|October|November|December|20\d\d)\b/, `${p.slug}: undated price`);
    }
    assert.deepEqual(Object.keys(p.intro).sort(), ['en', 'he'], `${p.slug}: partial translations`);
  }
});
