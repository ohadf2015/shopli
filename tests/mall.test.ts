import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MALL_ROOMS, SHELF_MAX, SHELF_MIN, buildMallStock, mallTag, shopFor } from '../lib/mall-stock';
import { withEnglishNames } from '../lib/mall-names';
import { MALL_PATH } from '../lib/mall-path';
import { euPicks } from './mall-picks';

const picks = euPicks();
const every = new Set(picks.map((p) => p.productId));
const stock = buildMallStock(picks, every, 'eu');
const titleOf = (id: string) => picks.find((p) => p.productId === id)!.title;

test('each product stands in the one shop its own title belongs to', () => {
  const belongs: Array<[RegExp, string]> = [
    [/Dog Toy Snake/, 'companion'], [/Hand Warmers/, 'hearth'], [/Beanie Hat with LED Light/, 'hearth'], [/Heating Blanket/, 'hearth'],
    [/Desk Lamp/, 'lumen'], [/Humidifier/, 'lumen'], [/Tree Topper/, 'lumen'], [/Cable Clip/, 'lumen'], [/LED Battery Display/, 'current'],
    [/Smart Socket/, 'current'], [/Phone Case/, 'current'], [/USB Type C Cable/, 'current'], [/Garlic/, 'galley'], [/Measuring Cups/, 'galley'],
    [/Scalp/, 'vanity'], [/Wig/, 'vanity'], [/Makeup Bag/, 'vanity'], [/Prank/, 'attic'], [/Cartoon Tumbler/, 'attic'],
  ];
  for (const [re, shop] of belongs) {
    for (const p of picks.filter((x) => re.test(x.title))) assert.equal(shopFor(p.title), shop, p.title);
  }
  assert.equal(shopFor('Cat eye gel polish set'), 'vanity', 'cat eye is a nail colour, not a pet');
  assert.equal(shopFor('Stainless Steel Angle Grinder Disc'), null, 'a title that names no shop is left out');
});

test('a region with names in its own language gets the same shops', async () => {
  const hebrew = picks.map((p, i) => ({ ...p, title: `מוצר מספר ${i}` }));
  assert.equal(buildMallStock(hebrew, every, 'il').shops.length, 0);
  const askedFor: string[] = [];
  const named = await withEnglishNames('il', hebrew, {
    recorded: async (ids) => new Map(ids.filter((_, i) => i % 2).map((id) => [id, titleOf(id)])),
    asked: async (ids) => {
      askedFor.push(...ids);
      return new Map(ids.map((id) => [id, titleOf(id)]));
    },
  });
  assert.deepEqual(buildMallStock(named, every, 'il').shops, stock.shops);
  assert.ok(askedFor.length > 0 && askedFor.length < picks.length, 'only names we have no record of are looked up');
  const offline = await withEnglishNames('il', hebrew, { recorded: async () => { throw new Error('down'); }, asked: async () => new Map() });
  assert.equal(offline[0].title, hebrew[0].title);
  assert.equal(await withEnglishNames('eu', picks), picks);
});

test('a label says only what the records show', () => {
  for (const item of stock.items) {
    const p = picks.find((x) => x.productId === item.id)!;
    if (item.tag === 'best') assert.ok(p.recentPerDay >= 10, item.name);
    if (item.tag === 'trending') assert.ok(p.recentPerDay >= 3 && item.surge! >= 2, item.name);
    if (item.tag === 'drop') assert.ok(item.usual! > item.price && item.line!.length >= 5, item.name);
    else assert.equal(item.usual, undefined, item.name);
  }
  const quiet = picks.find((p) => /Power Bank/.test(p.title))!;
  assert.equal(quiet.reason, 'bestseller');
  assert.equal(mallTag(quiet), null, 'a best seller nobody bought this week gets no shelf');
  const drop = picks.find((p) => p.reason === 'price_drop')!;
  assert.notEqual(mallTag({ ...drop, price: drop.priceMedian! }), 'drop', 'a drop is measured against the price on the shelf now');
});

test('shops are full enough to visit and hold no twins', () => {
  assert.ok(stock.shops.length >= 4 && stock.shops.length <= MALL_ROOMS);
  for (const s of stock.shops) {
    const n = stock.items.filter((i) => i.shop === s.id).length;
    assert.ok(n >= SHELF_MIN && n <= SHELF_MAX, `${s.name}: ${n}`);
  }
  assert.equal(new Set(stock.items.map((i) => i.id)).size, stock.items.length);
  assert.equal(stock.items.filter((i) => /Sisal Cat/.test(titleOf(i.id))).length, 1);
});

test('a product without a promotion link gets no shelf', () => {
  const [lost] = stock.items;
  const rest = new Set([...every].filter((id) => id !== lost.id));
  assert.ok(!buildMallStock(picks, rest, 'eu').items.some((i) => i.id === lost.id));
  assert.deepEqual(buildMallStock(picks, new Set(), 'eu').items, []);
});

test('every buy link leaves through our redirect and is counted as the mall', () => {
  for (const item of stock.items) assert.equal(item.buy, `/api/go?id=${item.id}&src=mall&pid=${item.id}&region=eu`);
});

const filesIn = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? filesIn(join(dir, f)) : [join(dir, f)]));
const root = existsSync('pages') ? '.' : '..';
const mallCode = [...filesIn(join(root, 'components/mall')), join(root, `pages${MALL_PATH}.tsx`)];

test('no part of the mall links straight to AliExpress', () => {
  for (const f of mallCode) {
    const code = readFileSync(f, 'utf8');
    assert.ok(!/aliexpress\.(com|us)|s\.click/i.test(code), `${f} names an AliExpress address`);
    for (const [, href] of code.matchAll(/href=(\{[^}]*\}|"[^"]*")/g)) assert.match(href, /^\{\w+\.buy\}$/, `${f}: href=${href}`);
    assert.ok(!/location\.(href|assign)|window\.open/.test(code), `${f} opens a page without a link`);
  }
});

test('the mall is announced nowhere', () => {
  const word = MALL_PATH.slice(1);
  const places = [...filesIn(join(root, 'pages')), ...filesIn(join(root, 'lib')), ...filesIn(join(root, 'components')), ...filesIn(join(root, 'public')).filter((f) => /\.(txt|xml|json|md|html|webmanifest)$/.test(f))];
  const allowed = /lib[/\\]mall-path\.ts$/;
  for (const f of places) if (!allowed.test(f)) assert.ok(!readFileSync(f, 'utf8').includes(word), f);
  assert.match(readFileSync(join(root, `pages${MALL_PATH}.tsx`), 'utf8'), /noindex, nofollow/);
});
