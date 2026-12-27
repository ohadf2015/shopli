import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import {
  DECK_LANGS,
  DECK_MIN_READINGS,
  DECK_PATH,
  DECK_PER_KIND,
  applyDislikes,
  deckCopy,
  deckHistory,
  deckPath,
  deckSpanDays,
  mixDeck,
  seededRandom,
  skipSimilar,
  type DeckCard,
} from '../lib/deck';
import { DECK_NAV_LANGS, deckNavLabel } from '../lib/deck-nav';
import { DECK_MAX_STALE_DAYS, buildDeckCards, chipFor, type DeckRow } from '../lib/deck-build';
import { DROP_MIN_PCT, DROP_MIN_PER_DAY, SURGE_MIN_PER_DAY, type PickSnapshot } from '../lib/picks';
import { toolPageIndexable, TOOL_PAGES } from '../lib/index-policy';
import { pageType } from '../lib/analytics';
import { REGIONS } from '../lib/regions';
import { railBuyHref } from '../lib/out-link';

const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

const day = (start: string, i: number) => new Date(Date.parse(start) + i * 86400000).toISOString().slice(0, 10);

/** n daily readings ending 2026-12-07; orders grow by perDay a day; price from a list, last = today. */
function snaps(id: string, prices: number[], perDay: number): PickSnapshot[] {
  const n = prices.length;
  return prices.map((price, i) => ({ productId: id, seenOn: day('2026-12-07', i - (n - 1)), volume: 5000 + i * perDay, price }));
}

const row = (id: string, over: Partial<DeckRow> & { prices?: number[]; perDay?: number } = {}): DeckRow => ({
  productId: id,
  title: `Product ${id} unique${id} widget`,
  imageUrl: `https://img/${id}.jpg`,
  category: `cat-${id}`,
  rating: 97,
  volume: 5000,
  snaps: snaps(id, over.prices ?? [10, 10, 10, 10, 10, 10, 10, 10], over.perDay ?? 0),
  ...over,
});

const dropRow = (id: string, over: Partial<DeckRow> = {}) =>
  row(id, { prices: [...Array(10).fill(10), 7], perDay: DROP_MIN_PER_DAY + 2, ...over });

test('a verified drop is a chip only with enough readings of our own, and a buyer behind it', () => {
  const [c] = buildDeckCards([dropRow('1')]);
  assert.equal(c.chip.kind, 'drop');
  assert.equal(c.chip.value, 30);
  assert.ok(c.hist.length >= DECK_MIN_READINGS);

  // Too few readings: no drop chip, and no price line.
  const thin = buildDeckCards([row('2', { prices: [10, 10, 10, 7], perDay: 6 })]);
  assert.ok(thin.every((x) => x.chip.kind !== 'drop'));
  assert.ok(thin.every((x) => x.hist.length === 0));

  // Enough days, but it cost this little before: the product page calls that no drop, and neither does the chip.
  const usual = snaps('5', [...Array(10).fill(10), 7], 6);
  const cheapBefore = [{ day: day('2026-12-07', -40), price: 7, volume: null }, ...usual.map((s) => ({ day: s.seenOn, price: s.price!, volume: s.volume }))];
  assert.ok(buildDeckCards([row('5', { snaps: usual, history: cheapBefore })]).every((x) => x.chip.kind !== 'drop'));

  // A cheaper price on something nobody buys is a clearance shelf, not a drop.
  const idle = buildDeckCards([dropRow('3', { snaps: snaps('3', [...Array(10).fill(10), 7], 0) })]);
  assert.ok(idle.every((x) => x.chip.kind !== 'drop'));

  // Under the pick's own minimum is rounding noise.
  const small = buildDeckCards([row('4', { prices: [...Array(10).fill(10), 10 - (DROP_MIN_PCT - 2) / 10], perDay: 6 })]);
  assert.ok(small.every((x) => x.chip.kind !== 'drop'));
});

test('fast sellers say orders per day, and only when the rate is real', () => {
  const [c] = buildDeckCards([row('5', { perDay: SURGE_MIN_PER_DAY + 9 })]);
  assert.equal(c.chip.kind, 'sold');
  assert.equal(c.chip.value, SURGE_MIN_PER_DAY + 9);
  assert.equal(chipFor({ dropPct: 0, recentPerDay: 1, surge: 1, perDay: 1 }, 8, 80, 10, null), null);
});

test('top-rated items carry their buyers feedback; everything else without a chip is left out', () => {
  const rated = buildDeckCards([row('6', { perDay: 0, rating: 97, volume: 5000 })]);
  assert.deepEqual(rated.map((c) => c.chip), [{ kind: 'rated', value: 97 }]);
  assert.equal(buildDeckCards([row('7', { perDay: 0, rating: 94.5, volume: 5000 })]).length, 0);
});

test('the quality floor, the showcase bar, stale listings and missing photos never make a card', () => {
  assert.equal(buildDeckCards([row('8', { rating: 80, perDay: 12 })]).length, 0);
  assert.equal(buildDeckCards([row('9', { volume: 20, perDay: 12 })]).length, 0);
  assert.equal(buildDeckCards([row('10', { imageUrl: '', perDay: 12 })]).length, 0);
  const old = row('11', { perDay: 12, snaps: snaps('11', [10, 10, 10, 10, 10, 10, 10, 10].slice(0, 8), 12).map((s, i) => ({ ...s, seenOn: day('2026-12-07', i - 7 - DECK_MAX_STALE_DAYS - 2) })) });
  assert.deepEqual(buildDeckCards([old, row('12', { perDay: 12 })]).map((c) => c.id), ['12']);
});

test('the same item from several sellers is one card, and each kind is capped', () => {
  const twins = [row('20', { perDay: 12, title: 'Mini fan USB desk' }), row('21', { perDay: 11, title: 'USB Mini Fan desk' })];
  assert.equal(buildDeckCards(twins).length, 1);
  const words = ['lamp', 'kettle', 'tripod', 'wallet', 'blender', 'scooter', 'speaker', 'pillow', 'camera', 'hammer', 'sandal', 'guitar'];
  const many = Array.from({ length: 12 }, (_, i) => row(String(100 + i), { perDay: 12, title: `${words[i]} alpha${words[i]} beta${words[i]}` }));
  assert.equal(buildDeckCards(many, 5).length, 5);
  assert.equal(DECK_PER_KIND > 5, true);
});

const card = (id: string, kind: DeckCard['chip']['kind'], category = `c${id}`, title = `title ${id} word${id}`): DeckCard => ({
  id, title, price: 5, imageUrl: 'x', category, chip: { kind, value: 5 }, hist: [], asOf: '2026-12-07', rating: 97, volume: 1000,
});
const pool = [
  ...Array.from({ length: 10 }, (_, i) => card(`d${i}`, 'drop')),
  ...Array.from({ length: 10 }, (_, i) => card(`s${i}`, 'sold')),
  ...Array.from({ length: 10 }, (_, i) => card(`r${i}`, 'rated')),
];

test('the shuffle is per seed: stable for one session, different between sessions, and loses nothing', () => {
  const a = mixDeck(pool, 7).map((c) => c.id);
  assert.deepEqual(a, mixDeck(pool, 7).map((c) => c.id));
  assert.notDeepEqual(a, mixDeck(pool, 8).map((c) => c.id));
  assert.deepEqual([...a].sort(), pool.map((c) => c.id).sort());
  assert.equal(seededRandom(1)() === seededRandom(1)(), true);
});

test('the mix interleaves the three kinds, and a missing kind costs nothing', () => {
  const kinds = mixDeck(pool, 3).map((c) => c.chip.kind);
  for (let i = 0; i + 2 < kinds.length; i += 3) assert.equal(new Set(kinds.slice(i, i + 3)).size, 3, kinds.slice(i, i + 3).join());
  const two = mixDeck(pool.filter((c) => c.chip.kind !== 'sold'), 3);
  assert.equal(two.length, 20);
  assert.deepEqual(mixDeck([], 1), []);
});

test('neighbours from one category are pulled apart when another card can go between', () => {
  const same = [card('a', 'drop', 'tools'), card('b', 'drop', 'tools'), card('c', 'drop', 'kitchen'), card('d', 'drop', 'pets')];
  const out = mixDeck(same, 5);
  for (let i = 1; i < out.length; i++) assert.notEqual(out[i].category, out[i - 1].category);
});

test('not for me drops look-alikes, pushes the category back, and never empties the deck', () => {
  const q = [
    card('1', 'drop', 'phone', 'Magnetic wireless charger stand'),
    card('2', 'sold', 'phone', 'Phone cable braided fast'),
    card('3', 'rated', 'pets', 'Cat water fountain quiet'),
    card('4', 'sold', 'kitchen', 'Magnetic wireless charger stand holder'),
  ];
  const out = skipSimilar(q.slice(1), q[0]);
  assert.deepEqual(out.map((c) => c.id), ['3', '2']);
  assert.equal(skipSimilar([], q[0]).length, 0);
  assert.equal(skipSimilar([q[1]], q[0]).length, 1, 'same category goes last, not away');
});

test('earlier not-for-me choices hide products and sink their categories', () => {
  const out = applyDislikes(pool.slice(0, 4), { ids: ['d0'], categories: { cd1: 2 } });
  assert.deepEqual(out.map((c) => c.id), ['d2', 'd3', 'd1']);
});

test('the price line is rebuilt from days-before offsets, oldest first', () => {
  const c = { hist: [[0, 7], [1, 10], [3, 11]] as Array<[number, number]>, asOf: '2026-12-07' };
  assert.deepEqual(deckHistory(c).map((p) => [p.day, p.price]), [['2026-12-04', 11], ['2026-12-06', 10], ['2026-12-07', 7]]);
  assert.equal(deckSpanDays(c), 3);
  assert.equal(deckSpanDays({ hist: [] }), 0);
});

const BANNED = /\b(hurry|only \d+ left|left in stock|ending soon|countdown|people (are )?(viewing|watching)|viewing now|selling fast|last chance|limited time|guarantee)/i;
const OTHER_SITES = /amazon|temu|ebay|walmart|shein|etsy/i;

test('the deck speaks every site language, with no pressure claims and no other sites', () => {
  const langs = [...new Set(Object.values(REGIONS).map((r) => r.lang))].sort();
  assert.deepEqual([...DECK_LANGS].sort(), langs);
  assert.deepEqual([...DECK_NAV_LANGS].sort(), langs);
  const en = deckCopy('en');
  for (const lang of langs) {
    const t = deckCopy(lang);
    assert.equal(t.nav, deckNavLabel(lang));
    const strings: string[] = [
      t.nav, t.metaTitle, t.metaDesc, t.h1, t.next, t.save, t.saved, t.notForMe, t.details, t.position(3, 40),
      t.chip.drop(25), t.chip.sold(12), t.chip.rated(97), t.line(14), t.lineNote, t.swipe, t.keys('→', '←'),
      t.skipped, t.loading, t.emptyTitle, t.emptyBody, t.endTitle, t.endBody, t.again, t.seeTrending, t.seeWishlist,
    ];
    for (const s of strings) {
      assert.ok(s && s.trim() === s, `${lang}: empty or padded copy`);
      assert.ok(!BANNED.test(s) && !OTHER_SITES.test(s), `${lang}: ${s}`);
    }
    assert.match(t.chip.drop(25), /25/);
    assert.match(t.chip.sold(12), /12/);
    assert.match(t.chip.rated(97), /97/);
    if (lang !== 'en') {
      assert.notEqual(t.metaTitle, en.metaTitle, lang);
      assert.notEqual(t.chip.drop(1), en.chip.drop(1), lang);
    }
  }
});

test('Hebrew copy has no Latin words, and every region gets a deck path', () => {
  const he = deckCopy('he');
  for (const s of [he.nav, he.metaTitle.replace('| שופלי', ''), he.metaDesc, he.next, he.save, he.notForMe, he.skipped, he.emptyBody, he.endBody]) {
    assert.ok(!/[A-Za-z]{2,}/.test(s), s);
  }
  for (const code of Object.keys(REGIONS)) assert.equal(deckPath(code), `/${code}/${DECK_PATH}`);
});

test('the deck is a noindex tool page, absent from the sitemap, and has its own analytics page type', () => {
  assert.deepEqual([...TOOL_PAGES], [DECK_PATH]);
  assert.equal(toolPageIndexable(DECK_PATH), false);
  assert.equal(toolPageIndexable('trending'), true);
  assert.match(read('pages/[region]/surprise.tsx'), /noindex=\{!toolPageIndexable\(DECK_PATH\)\}/);
  const sitemap = read('pages/sitemap.xml.tsx');
  assert.ok(!sitemap.includes(DECK_PATH) && !/lib\/deck/.test(sitemap));
  assert.equal(pageType('/us/surprise'), 'deck');
  assert.equal(pageType('/il/surprise/'), 'deck');
});

test('the deck reports its five events, buys through the affiliate exit, and honours "not for me"', () => {
  const src = read('components/DealDeck.tsx');
  for (const e of ['deck_open', 'card_next', 'card_save', 'card_not_for_me', 'card_buy_click']) {
    assert.ok(read('lib/analytics.ts').includes(`'${e}'`), e);
  }
  assert.match(src, /trackDeck\('deck_open'/);
  assert.match(src, /trackDeck\('card_buy_click'/);
  assert.match(src, /'card_next' : kind === 'save' \? 'card_save' : 'card_not_for_me'/);
  assert.match(src, /markNotForMe\(region, card\.id, card\.category\)/);
  assert.match(src, /href=\{railBuyHref\(card\.id, region\)\}/);
  assert.match(src, /data-cta="deck"/);
  assert.match(src, /rel="nofollow sponsored noopener noreferrer"/);
  assert.match(src, /\/product\/\$\{card\.id\}/);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /onPointerDown/);
  assert.match(src, /keydown/);
  assert.equal(railBuyHref('1005', 'us'), '/api/go?id=1005&region=us');
  assert.ok(!/href=\{[^}]*aliexpress\.com/.test(src), 'no bare AliExpress link');
});

test('only the deck route imports the deck, so the other pages do not grow', () => {
  const importers: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(join(root, dir))) {
      const rel = `${dir}/${f}`;
      if (['node_modules', '.next', '.test-build', 'tests', '.git'].includes(f)) continue;
      if (statSync(join(root, rel)).isDirectory()) walk(rel);
      else if (/\.(tsx?|js)$/.test(f) && /from '[./]*\/(components\/DealDeck|lib\/deck|lib\/deck-build|lib\/deck-store)'/.test(read(rel))) importers.push(rel);
    }
  };
  for (const d of ['pages', 'components', 'lib']) walk(d);
  assert.deepEqual(importers.filter((f) => !f.startsWith('lib/deck') && f !== 'components/DealDeck.tsx').sort(), ['pages/[region]/surprise.tsx']);
  // Header and the homepage take only the short label module.
  for (const f of ['components/Header.tsx', 'pages/[region]/index.tsx']) {
    assert.match(read(f), /from '..?\/(\.\.\/)?lib\/deck-nav'/);
    assert.ok(!/lib\/deck'/.test(read(f)), f);
  }
});
