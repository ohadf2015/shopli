import { createHash } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { SearchProduct } from '../lib/aliexpress';
import { CLEAN, cleanest, cutProduct } from '../lib/mall-cut';
import { again, outdated, settled } from '../components/mall/again';
import { covered, uncover } from '../components/mall/back';
import type { Mode, SheetName } from '../components/mall/store';
import { bestPhoto } from '../lib/mall-photo';
import { mallProductInfo } from '../lib/mall-product';
import { MALL_ROOMS, SHOP_IDS, SHELF_MAX, SHELF_MIN, buildMallStock, mallTag, shelfName, shopFor } from '../lib/mall-stock';
import { withEnglishNames } from '../lib/mall-names';
import { getAllCollections } from '../lib/collections';
import { OPEN_SHOPS, PICTURED_SHOPS, isPictured, mallHref, mallPageCopy, shopForCollection } from '../lib/mall-page';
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
    for (const [, href] of code.matchAll(/href=(\{[^}]*\}|"[^"]*")/g)) {
      // the import tax note names its official source
      if (href === '{info.tax.source}') continue;
      // its own font, from our own address
      if (href === '{MALL_FONT_FILE}') continue;
      // and the way back to Shopli when the mall cannot open
      if (href === '"/"') continue;
      assert.match(href, /^\{\w+\.buy\}$/, `${f}: href=${href}`);
    }
    assert.ok(!/location\.(href|assign)|window\.open/.test(code), `${f} opens a page without a link`);
  }
});

test('the mall itself stays out of search engines, and its address is written in one place', () => {
  const word = MALL_PATH.slice(1);
  const places = [...filesIn(join(root, 'pages')), ...filesIn(join(root, 'lib')), ...filesIn(join(root, 'components')), ...filesIn(join(root, 'public')).filter((f) => /\.(txt|xml|json|md|html|webmanifest)$/.test(f))];
  const allowed = /lib[/\\]mall-path\.ts$/;
  for (const f of places) if (!allowed.test(f)) assert.ok(!readFileSync(f, 'utf8').includes(word), f);
  assert.match(readFileSync(join(root, `pages${MALL_PATH}.tsx`), 'utf8'), /noindex, nofollow/);
  for (const f of ['sitemap.xml', 'llms.txt']) assert.ok(!/mall-path|mallHref/.test(readFileSync(join(root, `pages/${f}.tsx`), 'utf8')), f);
});

test('the page about the mall says the same in both languages and shows pictures that exist', () => {
  const [en, he] = [mallPageCopy('en'), mallPageCopy('he')];
  assert.deepEqual([he.faq.length, he.steps.map((s) => s.img)], [en.faq.length, en.steps.map((s) => s.img)]);
  for (const t of [en, he]) {
    assert.ok(t.description.length <= 160, `${t.description.length}`);
    for (const s of t.steps) assert.ok(existsSync(join(root, `public/mall/phone-${s.img}.webp`)), s.img);
  }
  for (const id of PICTURED_SHOPS) assert.ok(existsSync(join(root, `public/mall/shop-${id}.webp`)), id);
  assert.equal(OPEN_SHOPS, MALL_ROOMS);
  // The number of open shops changes by day and region, so only the intro names it, from today's count.
  for (const t of [en, he]) assert.doesNotMatch(JSON.stringify(t), /\bsix\b|שש חנויות|שש החנויות/i);
  assert.match(en.intro(5), /between five shops/);
  assert.match(he.intro(5), /בין חמש חנויות/);
  assert.match(en.intro(0), /through its shops/);
  assert.deepEqual(SHOP_IDS.filter((id) => !isPictured(id)), []);
  for (const { id, what } of stock.shops) if (isPictured(id)) assert.equal(en.what[id], what);
});

test('a page shows the shop that sells what it is about', () => {
  assert.equal(shopForCollection('kitchen'), 'galley');
  assert.equal(shopForCollection('car'), null);
  assert.equal(mallHref('il', 'galley'), `${MALL_PATH}?region=il&shop=galley`);
  const slugs = new Set(getAllCollections().map((c) => c.slug));
  for (const slug of ['pet', 'kitchen', 'lighting', 'wireless-audio', 'skincare-routine']) assert.ok(slugs.has(slug) && shopForCollection(slug), slug);
});

test('a name on a shelf ends at the word that says what the thing is', () => {
  assert.equal(shelfName('90 Degree USB Type C Cable 100W Quick Charging Data Transfer Cables Portable'), '90 Degree USB Type C Cable');
  assert.equal(shelfName('Vegetable Chopper Cutter Mandoline Slicer Cheese Grater - Food Onion Salad'), 'Vegetable Chopper Cutter Mandoline Slicer');
  assert.equal(shelfName('8pcs Measuring Cups & Spoons Set,Stackable Nesting Measure Cups'), 'Measuring Cups & Spoons');
  assert.equal(shelfName('1Foldable Portable Phone Stand Holder For Desk'), 'Foldable Portable Phone Stand Holder');
  assert.equal(shelfName('3/6/10/30/40pcsbrow Razor Portable Eyebrow Trimmer'), 'Brow Razor');
  assert.equal(shelfName('16.5 Inches Dog Toy Snake Interactive'), '16.5 Inches Dog Toy');
  assert.ok(shelfName('Something nobody has a word for that goes on and on and on for ever').length <= 44);
});

/** A picture with `inside` painted on a plain ground. */
function picture(w: number, h: number, ground: number[], inside: (x: number, y: number) => number[] | null) {
  const p = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) p.set([...(inside(i % w, Math.floor(i / w)) ?? ground), 255], i * 4);
  return p;
}
const RED = [190, 40, 40];
const ball = (x: number, y: number) => (Math.hypot(x - 100, y - 100) < 55 ? RED : null);

test('a product on a plain ground is cut out of its photo', () => {
  const cut = cutProduct(picture(200, 200, [250, 250, 250], ball), 200, 200)!;
  assert.ok(cut.score >= CLEAN, String(cut.score));
  assert.equal(cut.alpha[100 * 200 + 100], 255);
  assert.equal(cut.alpha[10 * 200 + 10], 0);
  assert.ok(Math.abs(cut.box[2] - 110) < 6 && Math.abs(cut.box[3] - 110) < 6, String(cut.box));
});

test('a busy scene and a framed picture are not taken for a product', () => {
  const scene = cutProduct(picture(200, 200, [0, 0, 0], (x, y) => [(x * 37 + y * 91) % 255, (x * 11 + y * 53) % 255, (x * 71) % 255]), 200, 200);
  assert.ok(!scene || scene.score < CLEAN);
  const frame = cutProduct(picture(200, 200, [250, 250, 250], (x, y) => (x > 30 && x < 170 && y > 30 && y < 170 ? RED : null)), 200, 200);
  assert.ok(!frame || frame.score < CLEAN);
});

test('the main photo wins unless another one is clearly cleaner', async () => {
  assert.equal(cleanest([0.9, 0.95]), 0);
  assert.equal(cleanest([0.55, null, 1]), 2);
  assert.equal(cleanest([0.2, null, 0.3]), null);
  const photos = ['https://ae01.alicdn.com/kf/a.jpg', 'https://ae01.alicdn.com/kf/b.jpg'];
  assert.equal(await bestPhoto(photos, async () => new Response(null, { status: 500 })), photos[0]);
});

const listing = (more: Partial<SearchProduct> = {}): SearchProduct => ({
  id: '1005000000000001', title: 'Mug', price: 4.2, originalPrice: 9, currency: 'EUR', imageUrl: 'https://ae01.alicdn.com/kf/a.jpg',
  images: ['https://ae01.alicdn.com/kf/a.jpg', 'https://ae01.alicdn.com/kf/b.jpg'], rating: 96.4, volume: 812, shopName: 'Mug store', category: 'Kitchen', freeShipping: false, discount: '', ...more,
} as SearchProduct);

test('a product opens on what its Shopli page says, and leaves out what is not known', () => {
  const p = mallProductInfo(listing(), { region: 'eu', symbol: '€', history: [], reviews: null });
  assert.deepEqual([p.photos.length, p.positive, p.orders, p.seller, p.check.kind, p.buyers], [2, 96, 812, 'Mug store', 'new', null]);
  assert.equal(new URL(p.tax!.source).hostname, 'taxation-customs.ec.europa.eu');
  assert.equal(mallProductInfo(listing({ rating: 0 }), { region: 'eu', symbol: '€', history: [], reviews: null }).positive, null);
  const il = mallProductInfo(listing({ currency: 'ILS', price: 40 }), { region: 'il', symbol: '₪', history: [], reviews: null });
  assert.match(new URL(il.tax!.source).hostname, /\.gov\.il$/);
});

test('what the mall fetches is kept out of search engines', () => {
  for (const f of ['photo', 'product', 'stock']) assert.match(readFileSync(join(root, `pages/api/mall/${f}.ts`), 'utf8'), /X-Robots-Tag', 'noindex/, f);
});

test('no effect hands React the promise that Chrome returns from a scroll call', () => {
  // React calls what an effect returns when the view closes. A promise there took the whole page down.
  const bad = /use(?:Layout)?Effect\(\s*\(\)\s*=>\s*(?!\{)[^;\n]*\.scroll\w*(?:\?\.)?\(/;
  assert.match('useEffect(() => box.current?.scrollTo?.(0, 0), [id]);', bad);
  for (const f of [...filesIn(join(root, 'components')), ...filesIn(join(root, 'pages'))].filter((f) => f.endsWith('.tsx')))
    assert.doesNotMatch(readFileSync(f, 'utf8'), bad, f);
});

test('one step back closes what is open in the mall before it leaves the page', () => {
  const run = (mode: Mode, sheet: SheetName | null) => {
    let s = { mode, sheet };
    const walk = () => { s = { ...s, mode: 'walk' }; };
    if (covered(s)) uncover(s, { setState: (n) => { s = { ...s, ...n }; }, putBack: walk, closeGift: walk });
    return s;
  };
  const open: Array<[Mode, SheetName | null]> = [['held', null], ['belt', null], ['gift', null], ['walk', 'basket'], ['walk', 'map'], ['held', 'finale'], ['sky', 'map']];
  for (const [mode, sheet] of open) {
    assert.ok(covered({ mode, sheet }), `${mode} ${sheet}`);
    assert.ok(!covered(run(mode, sheet)), `${mode} ${sheet}`);
  }
  for (const mode of ['walk', 'fly', 'sky', 'sit', 'intro'] as Mode[]) assert.ok(!covered({ mode, sheet: null }), mode);
  const mall = readFileSync(join(root, 'components/mall/Mall.tsx'), 'utf8');
  assert.match(mall, /backCloses\(/);
});

const tab = (online = true) => {
  const kept = new Map<string, string>();
  let loads = 0;
  const w = {
    navigator: { onLine: online },
    location: { reload: () => void loads++ },
    sessionStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) },
  } as unknown as Window;
  return { w, loads: () => loads };
};

test('a copy of the mall that a browser saved from an earlier build knows that it is old', () => {
  assert.ok(outdated('aaa', 'bbb'));
  assert.ok(!outdated('aaa', 'aaa'));
  // Outside Vercel there is no build name to go by, and an old answer has none.
  for (const [mine, live] of [['', 'bbb'], ['aaa', ''], ['aaa', undefined]] as const) assert.ok(!outdated(mine, live));
});

test('a mall that did not load loads itself again once, and never in a loop', () => {
  const t = tab();
  assert.ok(again(t.w));
  assert.ok(!again(t.w));
  assert.equal(t.loads(), 1);
  settled(t.w);
  assert.ok(again(t.w), 'a later visit gets its own try');
  const off = tab(false);
  assert.ok(!again(off.w), 'offline the browser would show its own error page');
  assert.equal(off.loads(), 0);
  const shut = { navigator: { onLine: true }, location: { reload: () => assert.fail() }, get sessionStorage(): Storage { throw new Error('blocked'); } };
  assert.ok(!again(shut as unknown as Window));
});

test('the mall asks which build is live before it opens, and the page and the answer name theirs', () => {
  const mall = readFileSync(join(root, 'components/mall/Mall.tsx'), 'utf8');
  assert.ok(mall.indexOf('outdated(build, day.build)') > 0 && mall.indexOf('outdated(build, day.build)') < mall.indexOf('await loadMall('));
  for (const f of [`pages${MALL_PATH}.tsx`, 'pages/api/mall/stock.ts']) assert.match(readFileSync(join(root, f), 'utf8'), /process\.env\.SITE_BUILD/, f);
  assert.match(readFileSync(join(root, 'next.config.js'), 'utf8'), /SITE_BUILD: process\.env\.VERCEL_GIT_COMMIT_SHA/);
});

test('the files of the building get a new address whenever one of them changes', () => {
  // Browsers keep them for a week. Old and new ones under one address do not fit together, and the mall does not open.
  const dir = join(root, `public${MALL_PATH}`);
  const sum = createHash('sha256');
  for (const f of readdirSync(dir).sort()) sum.update(f).update(readFileSync(join(dir, f)));
  const edition = readFileSync(join(root, 'components/mall/scene/world.ts'), 'utf8').match(/EDITION = '\?v=(\d+)'/)?.[1];
  assert.deepEqual([edition, sum.digest('hex').slice(0, 12)], ['2', '5efd6169aed3'], 'raise EDITION in world.ts, then note both here');
});
