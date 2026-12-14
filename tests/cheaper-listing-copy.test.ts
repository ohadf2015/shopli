import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHEAPER_COPY as COPY } from '../lib/cheaper-listing-copy';

test('one other listing is never described with the plural sentence', () => {
  const one = { en: /1 other listing /, he: /הצעה אחת/, de: /Ein weiteres Angebot/, fr: /Une autre offre/, es: /otro anuncio/, it: /un altro annuncio/, ru: /одно предложение/ };
  assert.deepEqual(Object.keys(COPY).sort(), Object.keys(one).sort());
  for (const [lang, singular] of Object.entries(one)) {
    assert.match(COPY[lang].best(1), singular, lang);
    assert.doesNotMatch(COPY[lang].best(3), singular, lang);
    assert.match(COPY[lang].best(3), /3/, lang);
  }
});
