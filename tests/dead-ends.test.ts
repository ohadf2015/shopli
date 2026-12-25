import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.ALIEXPRESS_APP_KEY = 'test-key';
process.env.ALIEXPRESS_APP_SECRET = 'test-secret';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import Router from 'next/router';
import { DeskRobotHub, DeskRobotKindPage } from '../components/DeskRobotView';
import PhotoButton, { PhotoViewer } from '../components/PhotoButton';
import PopcornPickCard from '../components/PopcornPick';
import RegionHint from '../components/RegionHint';
import byIds from '../pages/api/products/by-ids';
import suggestApi from '../pages/api/search/suggest';
import { getServerSideProps as searchPage } from '../pages/[region]/search';
import type { Closest } from '../lib/closest';
import { run } from './fixtures/run-component';

const realFetch = globalThis.fetch;
const realZone = Intl.DateTimeFormat;
const g = globalThis as any;
afterEach(() => {
  globalThis.fetch = realFetch;
  Intl.DateTimeFormat = realZone;
  delete g.window;
});
const settle = () => new Promise((r) => setTimeout(r, 20));
const page = (el: any) =>
  renderToStaticMarkup(createElement(RouterContext.Provider, { value: { asPath: '/us', pathname: '', query: {}, events: { on() {}, off() {} }, isReady: true } as any }, el));

const closest: Closest = {
  mode: 'closest',
  cards: [{ productId: '1005001', title: 'Robot', imageUrl: 'https://ae01.alicdn.com/a.jpg', price: 9, why: '', badge: '', tone: 'hot', stars: 0 }],
};
const none = (kind: string) => ({ kind, listings: [], topPickId: null, checkedAt: '2026-12-22T00:00:00.000Z' }) as any;
const GUIDES: Array<[string, any, RegExp]> = [
  ['popcorn us', createElement(PopcornPickCard, { pick: null, closest, placement: 'popcorn_hub', region: 'us' }), /commission/i],
  ['popcorn il', createElement(PopcornPickCard, { pick: null, closest, placement: 'popcorn_hub', region: 'il' }), /עמלה/],
  ['robot kind', createElement(DeskRobotKindPage, { region: 'us', data: none('kids'), closest }), /commission/i],
  ['robot hub', createElement(DeskRobotHub, { region: 'us', kinds: [none('kids')], closest: [closest] }), /commission/i],
];

for (const [name, el, notice] of GUIDES) {
  test(`${name}: products offered instead of a pick come with the affiliate notice and a tracked buy button`, () => {
    const html = page(el);
    const main = html.slice(html.indexOf('data-rail="guide_closest"'), html.includes('<footer') ? html.lastIndexOf('<footer') : undefined);
    assert.match(main, notice);
    const buy = main.match(/<a [^>]*data-cta="guide_closest_buy"[^>]*>/)?.[0] ?? '';
    assert.match(buy, /href="\/api\/go\?id=1005001&amp;region=(us|il)"/);
    assert.match(buy, /rel="[^"]*sponsored/);
  });
}

const reply = () => {
  const out = { headers: {} as Record<string, string>, code: 0, body: null as any };
  const res = { setHeader: (k: string, v: string) => { out.headers[k] = v; }, status: (c: number) => { out.code = c; return res; }, json: (b: any) => { out.body = b; return res; } };
  return { out, res: res as any };
};
const aliexpress = (answer: (method: string) => unknown) => {
  globalThis.fetch = (async (u: any) => {
    const method = new URL(String(u?.url || u)).searchParams.get('method') || '';
    return Response.json({ [`${method.replace(/\./g, '_')}_response`]: answer(method) });
  }) as typeof fetch;
};

test('prices by id: a failed lookup is reported and never cached; a listing not sold there is a cached answer', async () => {
  aliexpress(() => ({ resp_result: { resp_code: 500 } }));
  const failed = reply();
  await byIds({ method: 'GET', headers: {}, query: { ids: '1005006', region: 'us', offer: '1' } } as any, failed.res);
  assert.equal(failed.out.body.success, false);
  assert.deepEqual(failed.out.body.products, []);
  assert.equal(failed.out.headers['Cache-Control'], 'no-store');

  aliexpress(() => ({ resp_result: { resp_code: 200, result: { products: {} } } }));
  const gone = reply();
  await byIds({ method: 'GET', headers: {}, query: { ids: '1005007', region: 'us', offer: '1' } } as any, gone.res);
  assert.equal(gone.out.body.success, true);
  assert.match(gone.out.headers['Cache-Control'], /s-maxage=300/);
});

async function regionLink(answer: () => Promise<Response>) {
  let asked = '';
  globalThis.fetch = (async (u: any) => { asked = String(u); return answer(); }) as typeof fetch;
  Intl.DateTimeFormat = (() => ({ resolvedOptions: () => ({ timeZone: 'America/New_York' }) })) as any;
  g.window = { location: { pathname: '/uk/product/1005006', search: '' } };
  const hint = run(RegionHint, { region: 'uk', productId: '1005006', price: 10 });
  await settle();
  hint.render();
  return { href: hint.find('a')?.props.href, asked };
}

test('the link to another country goes away only when the product is not sold there', async () => {
  const sold = await regionLink(async () => Response.json({ success: true, products: [{ id: '1005006', price: 9, currency: 'USD' }] }));
  assert.equal(sold.href, '/us/product/1005006');
  assert.match(sold.asked, /region=us&offer=1/);
  assert.equal((await regionLink(async () => Response.json({ success: true, products: [] }))).href, undefined);
  assert.equal((await regionLink(async () => Response.json({ success: false, products: [] }))).href, '/us/product/1005006');
  assert.equal((await regionLink(async () => { throw new Error('offline'); })).href, '/us/product/1005006');
});

test('a Spanish visitor on the euro page is offered the Spanish page even when the price is the same, but only if it is sold there', async () => {
  const offered = async (products: unknown[]) => {
    globalThis.fetch = (async () => Response.json({ success: true, products })) as typeof fetch;
    Intl.DateTimeFormat = (() => ({ resolvedOptions: () => ({ timeZone: 'Europe/Madrid' }) })) as any;
    g.window = { location: { pathname: '/eu/product/1005006', search: '' } };
    const hint = run(RegionHint, { region: 'eu', productId: '1005006', price: 10 });
    await settle();
    hint.render();
    return hint.find('a')?.props.href;
  };
  assert.equal(await offered([{ id: '1005006', price: 10, currency: 'EUR' }]), '/es/product/1005006');
  assert.equal(await offered([]), undefined);
});

function viewer(region = 'us') {
  const pans: number[][] = [];
  const stage = { clientWidth: 400, clientHeight: 400, scrollWidth: 1000, scrollHeight: 1000, scrollTo() {}, scrollBy: (x: number, y: number) => pans.push([x, y]) };
  const v = run(PhotoViewer, { photos: ['a.jpg', 'b.jpg', 'c.jpg'], start: 0, region, dialog: { current: { showModal() {} } } as any, onClose() {} }, [stage]);
  const act = (type: string, on: string, event: object) => { v.find(type)!.props[on]({ preventDefault() {}, ...event }); v.render(); };
  const key = (k: string) => act('dialog', 'onKeyDown', { key: k });
  const stageDiv = () => (v.tree() as any).props.children[1];
  const swipe = (dx: number) => {
    stageDiv().props.onTouchStart({ touches: [{ clientX: 200, clientY: 200 }] });
    stageDiv().props.onTouchEnd({ changedTouches: [{ clientX: 200 + dx, clientY: 200 }] });
    v.render();
  };
  const zoom = () => { stageDiv().props.children.props.onClick({ detail: 0, currentTarget: { getBoundingClientRect: () => ({}) } }); v.render(); };
  return { key, swipe, zoom, pans, shown: () => v.find('img')!.key };
}

test('photo viewer: swipes and arrows change the photo, and only pan once it is enlarged', () => {
  g.window = { visualViewport: { scale: 1 } };
  const v = viewer();
  v.swipe(-120);
  assert.equal(v.shown(), 'b.jpg');
  v.key('ArrowRight');
  assert.equal(v.shown(), 'c.jpg');
  g.window.visualViewport.scale = 2;
  v.swipe(-120);
  assert.equal(v.shown(), 'c.jpg', 'pinched in, a sideways drag is a pan');
  v.zoom();
  v.key('ArrowRight');
  v.key('ArrowDown');
  assert.equal(v.shown(), 'c.jpg');
  assert.deepEqual(v.pans, [[100, 0], [0, 100]]);
});

test('photo viewer: right to left pages turn the other way', () => {
  g.window = { visualViewport: { scale: 1 } };
  const v = viewer('il');
  v.key('ArrowLeft');
  assert.equal(v.shown(), 'b.jpg');
});

test('Back closes the photo and stays on the page; closing it takes the extra entry out again', () => {
  const entries: any[] = [{ as: '/us/product/1' }];
  const listeners = new Set<() => void>();
  let next: (to: any) => boolean = () => true;
  let loaded = 0;
  const back = () => {
    entries.pop();
    if (next(entries.at(-1))) loaded++;
    [...listeners].forEach((l) => l());
  };
  g.window = {
    history: { get state() { return entries.at(-1); }, pushState: (s: any) => entries.push(s), back },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  const real = Router.beforePopState;
  Router.beforePopState = ((cb: any) => { next = cb; }) as any;
  try {
    const b = run(PhotoButton, { photos: ['a.jpg'], region: 'us', place: 'product' });
    const open = () => {
      b.find('button')!.props.onClick();
      b.render();
      const view = b.find(PhotoViewer)!;
      view.props.dialog.current = { close: () => { view.props.onClose(); b.render(); } };
      assert.equal(entries.length, 2);
      return view;
    };
    open();
    back();
    assert.equal(b.find(PhotoViewer), null);
    open().props.dialog.current.close();
    assert.equal(b.find(PhotoViewer), null);
    assert.equal(entries.length, 1);
    assert.equal(loaded, 0, 'the page under the photo is not loaded again');
    assert.equal(listeners.size, 0);
    assert.equal(next({ as: '/us/product/1' }), true);
  } finally {
    Router.beforePopState = real;
  }
});

const SHARED = 'I just found this on AliExpress: robot vacuum https://a.aliexpress.com/_abc';

test('the search page looks for the product named in shared text', async () => {
  globalThis.fetch = (async () => new Response('', { status: 404 })) as typeof fetch;
  const res = { setHeader() {} };
  const got = (await searchPage({ params: { region: 'us' }, query: { q: SHARED }, req: { headers: {} }, res } as any)) as any;
  assert.equal(got.props.query, 'robot vacuum');
  assert.equal(got.props.error, null);
});

test('the search box suggests for the product named in shared text', async () => {
  globalThis.fetch = (async () => new Response('', { status: 404 })) as typeof fetch;
  const ask = async (q: string) => {
    const { out, res } = reply();
    await suggestApi({ method: 'GET', query: { region: 'us', q }, headers: {} } as any, res);
    return out.body.pages;
  };
  const plain = await ask('robot vacuum');
  assert.ok(plain.length > 0);
  assert.deepEqual(await ask(SHARED), plain);
});
