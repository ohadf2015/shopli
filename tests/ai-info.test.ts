import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AI_INFO_FACTS, AI_INFO_GROUPS, AI_INFO_URL, ORGANIZATION_ID, aiInfoJsonLd } from '../lib/ai-info';

const read = (f: string) => readFileSync(f, 'utf8').replace(/\s+/g, ' ');

test('every ai-info quote appears word for word in the English copy of its source file', () => {
  assert.ok(AI_INFO_FACTS.length >= 6);
  for (const f of AI_INFO_FACTS) {
    const src = read(f.file);
    const at = src.indexOf(f.quote);
    assert.ok(at >= 0, `${f.id}: quote not found in ${f.file}`);
    // The quote sits in the `en:` block, not in another language's copy.
    const before = src.slice(0, at);
    assert.ok(before.lastIndexOf(' en: ') > before.lastIndexOf(' he: '), `${f.id}: quote is not in the English copy`);
  }
});

test('every source is an absolute tryshopli.com URL of the page that renders the file', () => {
  for (const f of AI_INFO_FACTS) {
    assert.match(f.source, /^https:\/\/www\.tryshopli\.com\/eu(\/[a-z-]+)?$/, f.id);
    const page = /^pages\/\[region\]\/([a-z-]+)\.tsx$/.exec(f.file);
    if (page) assert.equal(f.source, `https://www.tryshopli.com/eu/${page[1]}`, f.id);
    else assert.equal(f.file, 'components/Footer.tsx', f.id);
  }
});

test('ids are unique and every fact belongs to a listed group', () => {
  const ids = AI_INFO_FACTS.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const f of AI_INFO_FACTS) {
    assert.match(f.id, /^[a-z0-9-]+$/);
    assert.ok(AI_INFO_GROUPS.includes(f.group), f.id);
    assert.ok(f.label && f.value && f.quote, f.id);
  }
});

test('the JSON-LD has one Claim per fact, quoting the same text', () => {
  const ld = aiInfoJsonLd() as any;
  const [org, page] = ld['@graph'];
  assert.equal(org['@id'], ORGANIZATION_ID);
  assert.equal(page['@id'], `${AI_INFO_URL}#entity-map`);
  assert.deepEqual(page.about, { '@id': ORGANIZATION_ID });
  assert.equal(page.hasPart.length, AI_INFO_FACTS.length);
  page.hasPart.forEach((claim: any, i: number) => {
    const f = AI_INFO_FACTS[i];
    assert.equal(claim['@type'], 'Claim');
    assert.equal(claim['@id'], `${AI_INFO_URL}#${f.id}`);
    assert.equal(claim.keywords, f.group);
    assert.equal(claim.appearance.text, f.quote);
    assert.equal(claim.appearance.isPartOf.url, f.source);
  });
});

test('/ai-info is in the sitemap, footer and llms.txt, and /entity-map redirects to it', () => {
  for (const f of ['pages/sitemap.xml.tsx', 'components/Footer.tsx', 'pages/llms.txt.tsx']) {
    assert.ok(read(f).includes('/ai-info'), f);
  }
  assert.ok(read('next.config.js').includes("{ source: '/entity-map', destination: '/ai-info', permanent: true }"));
});
