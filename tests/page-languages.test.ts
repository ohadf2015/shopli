import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REGIONS } from '../lib/regions';
import { PDP_COPY } from '../lib/pdp-copy';
import { PDP_BODY_COPY } from '../lib/pdp-body-copy';
import { buyCopy } from '../lib/buy-copy';
import { pdpAboutText, buildPdpFaq, buildPdpSpecs } from '../lib/pdp';
import { verdictLabel, verdictReason, type Verdict } from '../lib/verdict';
import type { SearchProduct } from '../lib/aliexpress';

const LANGS = [...new Set(Object.values(REGIONS).map((r) => r.lang))];

/** Every text of a copy object, by path; a function counts by being there. */
function texts(value: unknown, path = ''): Record<string, string> {
  if (typeof value === 'function') return { [path]: 'function' };
  if (value === null || typeof value !== 'object') return { [path]: String(value ?? '') };
  return Object.assign({}, ...Object.entries(value).map(([k, v]) => texts(v, `${path}.${k}`)));
}

test('every product page text has a version in every page language', () => {
  for (const lang of LANGS) {
    for (const [name, copy] of Object.entries({ PDP_COPY, PDP_BODY_COPY })) {
      const got = texts(copy[lang]);
      for (const path of Object.keys(texts(copy.en))) assert.ok(got[path]?.trim(), `${name}.${lang}${path}`);
    }
    if (lang !== 'en') assert.notDeepEqual(buyCopy(lang), buyCopy('en'), `buyCopy ${lang}`);
  }
});

test('the price check, description, specs and questions are not English on another language’s page', () => {
  const product = { title: 'X', price: 2, originalPrice: 3, currency: 'EUR', discount: '9%', categoryPath: 'C', shopName: 'S', rating: 96, volume: 1200, freeShipping: false } as unknown as SearchProduct;
  const verdict = (kind: Verdict['kind'], isLowest = false) => ({ kind, isLowest, spanDays: 51, vsMedianPct: 24, median: 2, low: 1, high: 3 }) as Verdict;
  const page = (lang: (typeof LANGS)[number]) => [
    pdpAboutText(product, lang),
    ...buildPdpFaq(product, lang).flatMap((f) => [f.q, f.a]),
    ...(['good', 'fair', 'wait', 'mixed', 'new'] as const).flatMap((k) => [verdictLabel(k, lang), verdictReason(verdict(k), lang, String)]),
    verdictReason(verdict('good', true), lang, String),
    buildPdpSpecs(product, lang).map((r) => r.label).join(),
  ];
  const english = page('en');
  for (const lang of LANGS.filter((l) => l !== 'en')) {
    page(lang).forEach((text, i) => {
      assert.ok(text && !/undefined/.test(text), `${lang} ${i}`);
      assert.notEqual(text, english[i], `${lang}: ${text}`);
    });
  }
});

// `rtl ? hebrew : english` leaves every other language in English. Structured data keeps it on purpose.
test('page texts are chosen by language, not by writing direction', () => {
  for (const f of [
    'pages/[region]/product/[id].tsx',
    'pages/[region]/collection/[collection].tsx',
    'pages/[region]/trending.tsx',
    'components/VerdictCard.tsx',
    'components/VideoHero.tsx',
    'components/BuyerReviews.tsx',
    'components/PdpPicks.tsx',
    'components/PdpRail.tsx',
  ]) {
    const markup = readFileSync(join(process.cwd(), f), 'utf8').split('\n').filter((l) => !/\bname: rtl|ogImage|const title =/.test(l)).join('\n');
    assert.doesNotMatch(markup, /rtl\s*\?\s*\(?\s*(['"`])[^'"`]*[\u0590-\u05FF]/, f);
  }
});
