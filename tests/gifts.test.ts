import test from 'node:test';
import assert from 'node:assert/strict';
import { GIFT_THEMES, GIFT_COPY, GIFT_LANGS, GIFT_REGIONS, FIDGET_CAP, giftThemeBySlug, liveGiftThemes, mostOrdered, recordedFirst, withinCap, priceCapFor, isGiftLang } from '../lib/gifts';
import { slotMatches } from '../lib/slot-match';
import { REGIONS } from '../lib/regions';

const slot = (theme: string, key: string) => giftThemeBySlug(theme)!.slots.find((s) => s.key === key)!;

test('nine themes with unique slugs and three slots each', () => {
  assert.equal(GIFT_THEMES.length, 9);
  assert.equal(new Set(GIFT_THEMES.map((t) => t.slug)).size, 9);
  for (const t of GIFT_THEMES) assert.equal(t.slots.length, 3, t.slug);
});

test('every string exists in all seven languages and carries no stray Latin-Hebrew gluing', () => {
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

test('every region has gift pages, and every site language is a gift language', () => {
  assert.deepEqual([...GIFT_REGIONS].sort(), Object.keys(REGIONS).sort());
  for (const code of GIFT_REGIONS) assert.ok(isGiftLang(REGIONS[code].lang), code);
  assert.deepEqual([...GIFT_LANGS].sort(), [...new Set(Object.values(REGIONS).map((r) => r.lang))].sort());
});

const SCRIPT: Record<string, RegExp> = {
  he: /[\u05D0-\u05EA]/,
  ru: /[\u0400-\u04FF]/,
};

test('each language is written in its own script: Hebrew and Russian in theirs, the rest in Latin', () => {
  const all: [string, string][] = [];
  for (const t of GIFT_THEMES) {
    for (const k of ['title', 'metaTitle', 'metaDesc', 'hub', 'h1', 'intro'] as const) for (const l of GIFT_LANGS) all.push([`${t.slug}.${k}.${l}#${l}`, t[k][l]]);
    for (const sl of t.slots) for (const k of ['caption', 'line', 'tip'] as const) for (const l of GIFT_LANGS) all.push([`${t.slug}.${sl.key}.${k}#${l}`, sl[k][l]]);
  }
  for (const l of GIFT_LANGS) for (const [k, v] of Object.entries(GIFT_COPY[l])) if (typeof v === 'string') all.push([`common.${k}#${l}`, v]);
  for (const [name, text] of all) {
    const lang = name.split('#')[1];
    const want = SCRIPT[lang];
    if (want) assert.ok(want.test(text), `${name} should be in its script: ${text}`);
    else assert.ok(!/[\u0400-\u04FF\u05D0-\u05EA]/.test(text), `${name} has a non-Latin script: ${text}`);
  }
});

test('the shared copy has every key in every language, and the price-cap line states the amount', () => {
  const keys = Object.keys(GIFT_COPY.en).sort();
  for (const l of GIFT_LANGS) {
    assert.deepEqual(Object.keys(GIFT_COPY[l]).sort(), keys, l);
    const cap = GIFT_COPY[l].capNote('€9');
    assert.ok(cap.includes('€9'), `${l} ${cap}`);
    assert.ok(GIFT_COPY[l].mostOrdered('300').includes('300'), l);
  }
});

test('no copy promises delivery, and none names another shop', () => {
  const banned = /arriv\w* (by|before)|guaranteed delivery|delivered by|by christmas|livr\w* avant|geliefert bis|entrega antes|consegn\w* entro|доставк\w* до|aliexpress\.com|amazon|temu|shein/i;
  for (const t of GIFT_THEMES) {
    for (const k of ['title', 'metaTitle', 'metaDesc', 'hub', 'h1', 'intro'] as const) for (const l of GIFT_LANGS) assert.ok(!banned.test(t[k][l]), `${t.slug}.${k} ${l}`);
    for (const sl of t.slots) for (const k of ['caption', 'line', 'tip'] as const) for (const l of GIFT_LANGS) assert.ok(!banned.test(sl[k][l]), `${t.slug}.${sl.key}.${k} ${l}`);
  }
  for (const l of GIFT_LANGS) for (const [k, v] of Object.entries(GIFT_COPY[l])) if (typeof v === 'string') assert.ok(!banned.test(v), `common.${k} ${l}`);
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

test('the Valentine edit opens on 5 January and closes after the 14th, every year', () => {
  const live = (y: number, m: number, d: number) => liveGiftThemes(new Date(Date.UTC(y, m - 1, d))).some((t) => t.slug === 'valentines');
  assert.equal(live(2026, 12, 14), false);
  assert.equal(live(2027, 1, 4), false);
  assert.equal(live(2027, 1, 5), true);
  assert.equal(live(2027, 2, 14), true);
  assert.equal(live(2027, 2, 15), false);
  assert.equal(live(2028, 1, 20), true);
  assert.equal(liveGiftThemes(new Date(Date.UTC(2026, 6, 1))).length, GIFT_THEMES.length - 1);
  assert.equal(liveGiftThemes(new Date(Date.UTC(2027, 0, 5)))[0].slug, 'valentines', 'the theme in season leads');
});

test('recordedFirst moves cards with a recorded rate up and drops none', () => {
  const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(recordedFirst(cards, new Map([['c', 4]])).map((c) => c.id), ['c', 'a', 'b']);
  assert.deepEqual(recordedFirst(cards, new Map()), cards);
});

test('Valentine slots take the gifts and leave the look-alikes', () => {
  assert.ok(slotMatches('custom name necklace stainless steel for women', slot('valentines', 'name')));
  assert.ok(!slotMatches('custom name dog collar tag', slot('valentines', 'name')));
  assert.ok(slotMatches('matching couple bracelets for lovers', slot('valentines', 'couple')));
  assert.ok(!slotMatches('couple pajama set', slot('valentines', 'couple')));
  assert.ok(slotMatches('eternal rose in glass dome led light gift', slot('valentines', 'rose')));
  assert.ok(!slotMatches('rose gold necklace in gift box', slot('valentines', 'rose')));
});
