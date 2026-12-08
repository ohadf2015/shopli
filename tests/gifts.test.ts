import test from 'node:test';
import assert from 'node:assert/strict';
import { GIFT_THEMES, GIFT_COPY, GIFT_LANGS, GIFT_REGIONS, FIDGET_CAP, giftThemeBySlug, mostOrdered, withinCap, priceCapFor, isGiftLang } from '../lib/gifts';
import { slotMatches } from '../lib/slot-match';
import { REGIONS } from '../lib/regions';

const slot = (theme: string, key: string) => giftThemeBySlug(theme)!.slots.find((s) => s.key === key)!;

test('eight themes with unique slugs and three slots each', () => {
  assert.equal(GIFT_THEMES.length, 8);
  assert.equal(new Set(GIFT_THEMES.map((t) => t.slug)).size, 8);
  for (const t of GIFT_THEMES) assert.equal(t.slots.length, 3, t.slug);
});

test('every string exists in English and Hebrew and carries no stray Latin-Hebrew gluing', () => {
  const strings: [string, Record<string, string>][] = [];
  for (const t of GIFT_THEMES) {
    for (const k of ['title', 'metaTitle', 'metaDesc', 'hub', 'h1', 'intro'] as const) strings.push([`${t.slug}.${k}`, t[k]]);
    for (const s of t.slots) for (const k of ['caption', 'line', 'tip'] as const) strings.push([`${t.slug}.${s.key}.${k}`, s[k]]);
  }
  for (const [name, l] of strings) {
    for (const lang of GIFT_LANGS) {
      assert.ok(l[lang] && l[lang].trim().length > 3, `${name} ${lang}`);
      assert.ok(!/[\u05D0-\u05EA][A-Za-z]|[A-Za-z][\u05D0-\u05EA]/.test(l[lang]), `${name} ${lang} glues scripts`);
    }
    assert.ok(/[\u05D0-\u05EA]/.test(l.he), `${name} he has Hebrew`);
  }
  for (const lang of GIFT_LANGS) {
    for (const v of Object.values(GIFT_COPY[lang])) assert.ok(typeof v === 'function' || v.length > 2);
  }
});

test('meta descriptions stay in a search-result length', () => {
  for (const t of GIFT_THEMES) {
    for (const lang of GIFT_LANGS) {
      assert.ok(t.metaDesc[lang].length <= 175, `${t.slug} ${lang} ${t.metaDesc[lang].length}`);
      assert.ok(t.metaTitle[lang].length <= 70, `${t.slug} ${lang} title`);
    }
  }
});

test('gift pages exist only for regions whose language has copy', () => {
  for (const code of GIFT_REGIONS) assert.ok(isGiftLang(REGIONS[code].lang), code);
  const without = Object.values(REGIONS).filter((r) => !(GIFT_REGIONS as readonly string[]).includes(r.code));
  for (const r of without) assert.ok(!isGiftLang(r.lang), r.code);
});

test('slot rules keep the product and reject look-alikes', () => {
  assert.ok(slotMatches('Retro Digital Camera 48MP Vlogging Compact Camera', slot('retro-cameras', 'digital')));
  assert.ok(!slotMatches('WiFi Mini Camera Hidden Spy Camera 1080P', slot('retro-cameras', 'digital')));
  assert.ok(!slotMatches('Dash Camera for Car 4K', slot('retro-cameras', 'digital')));
  assert.ok(slotMatches('Magcubic HY300 Pro Projector 4K Android 11', slot('projectors', 'mini')));
  assert.ok(!slotMatches('Galaxy Star Projector Night Light', slot('projectors', 'mini')));
  assert.ok(!slotMatches('Projector Replacement Lamp Bulb', slot('projectors', 'mini')));
  assert.ok(slotMatches('Galaxy Star Projector Night Light Astronaut', slot('projectors', 'star')));
  assert.ok(slotMatches('Self Adhesive Window Weather Stripping Seal Tape', slot('cozy-winter', 'draft')));
  assert.ok(!slotMatches('Car Door Weather Strip Rubber Seal', slot('cozy-winter', 'draft')));
  assert.ok(!slotMatches('Pet Heated Blanket for Dog Cat', slot('cozy-winter', 'blankets')));
  assert.ok(slotMatches('Slow Rising Squishy Toy Mochi Cat', slot('fidget-toys', 'squishy')));
  assert.ok(slotMatches('Christmas Fairy Lights USB Copper Wire 10m', slot('christmas-lights', 'lights')));
  assert.ok(!slotMatches('Christmas Tree Ornaments LED Light Up Baubles', slot('christmas-lights', 'ornaments')));
  assert.ok(slotMatches('Gua Sha Facial Massager Jade Roller Set', slot('beauty-tools', 'face')));
  assert.ok(!slotMatches('Halloween Cosplay Eye Mask Costume', slot('beauty-tools', 'comfort')));
  assert.ok(slotMatches('Automatic Rolling Ball Cat Toy USB Rechargeable', slot('pet-toys', 'cat')));
  assert.ok(!slotMatches('Cat Toy Stuffed Mouse Catnip', slot('pet-toys', 'cat')));
  assert.ok(!slotMatches('Micro USB Cable 2m', slot('creator-gear', 'audio')));
  assert.ok(slotMatches('USB Condenser Microphone for Podcast Recording', slot('creator-gear', 'audio')));
  assert.ok(slotMatches('Selfie Ring Light with Tripod Stand 26cm', slot('creator-gear', 'light')));
});

test('a price cap removes dearer cards, and a capped theme has a cap for every gift region', () => {
  const t = giftThemeBySlug('fidget-toys')!;
  for (const r of GIFT_REGIONS) assert.ok(priceCapFor(t, r)! > 0, r);
  assert.equal(priceCapFor(giftThemeBySlug('pet-toys')!, 'il'), undefined);
  const list = [{ price: 3 }, { price: FIDGET_CAP.us }, { price: FIDGET_CAP.us + 0.01 }, { price: 0 }];
  assert.deepEqual(withinCap(list, FIDGET_CAP.us).map((p) => p.price), [3, FIDGET_CAP.us]);
  assert.equal(withinCap(list, undefined).length, 4);
});

test('the spotlight is the most-ordered product, and only when orders are reported', () => {
  assert.equal(mostOrdered([{ volume: 5 }, { volume: 90 }, { volume: 7 }])!.volume, 90);
  assert.equal(mostOrdered([{ volume: 0 }, {}]), null);
  assert.equal(mostOrdered([]), null);
});
