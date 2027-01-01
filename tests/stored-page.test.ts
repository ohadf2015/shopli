import './ali-env';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HeadManagerContext } from 'next/dist/shared/lib/head-manager-context.shared-runtime';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import ProductPage, { getServerSideProps } from '../pages/[region]/product/[id]';
import markdown from '../pages/api/products/markdown';
import watch from '../pages/api/products/watch';
import go from '../pages/api/go';
import adminCalls from '../pages/api/admin/ali-calls';
import AdminCallsPage from '../pages/admin/aliexpress-calls';
import { SESSION_COOKIE } from '../lib/admin-session';
import { PRICE_PAGE_CACHE } from '../lib/cache';
import { batchByRegion, pricesDue } from '../lib/price-refresh';
import { priceCheckedLine } from '../lib/stored-page';
import { WANTED } from '../lib/wanted-prices';

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const CHATGPT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot';
const HOUR = 3600_000;

interface Copy { body: any; savedAt: number; pricedAt: number }
let copies: Map<string, Copy>;
let wantedWrites: Array<{ id: string; region: string; rank: number }>;
let aliCalls: string[];
let queries: string[];
let dbDown = false;

const product = (id: string, more = {}) => ({
  id, sku: '', title: 'Steel garlic press', price: 12.5, originalPrice: 20, currency: 'EUR', imageUrl: 'https://ae01.alicdn.com/a.jpg', images: [],
  affiliateLink: '', rating: 96, reviewCount: 0, volume: 900, category: 'Home', categoryPath: 'Home > Kitchen', shopName: 'Shop', shopId: '', discount: '', freeShipping: false, ...more,
});
const save = (id: string, ageHours: number, savedHours = ageHours, more = {}, region = 'eu') =>
  copies.set(`${id}/${region}`, { body: product(id, more), savedAt: Date.now() - savedHours * HOUR, pricedAt: Date.now() - ageHours * HOUR });

/** What Neon's HTTP endpoint answers, so the pages run on the real driver. */
function neonAnswer(query: string, params: any[]) {
  queries.push(query);
  let rows: Array<Record<string, unknown>> = [];
  if (query.includes('SELECT body, saved_at')) {
    const c = copies.get(`${params[0]}/${params[1]}`);
    if (c) rows = [{ body: JSON.stringify(c.body), saved_at: new Date(c.savedAt).toISOString(), priced_at: new Date(c.pricedAt).toISOString() }];
  } else if (query.includes('INSERT INTO wanted_prices')) {
    wantedWrites.push({ id: params[2], region: params[3], rank: Number(params[4]) });
  } else if (query.includes('FROM admin_sign_ins')) rows = [{ ok: 1 }];
  else if (query.includes('FROM hebrew_titles')) rows = [{ product_id: '1005000000000061', title: 'כותש שום' }];
  const names = Object.keys(rows[0] ?? {});
  return {
    command: 'SELECT', rowCount: rows.length, rowAsArray: true,
    fields: names.map((name) => ({ name, dataTypeID: name === 'body' ? 114 : 25 })), rows: rows.map((r) => names.map((k) => r[k])),
  };
}

function aliAnswer(url: string) {
  const q = new URL(url).searchParams;
  aliCalls.push(q.get('method') ?? '');
  const list = (q.get('product_ids') ?? '').split(',').map((id) => ({
    product_id: id, product_title: 'Live garlic press', target_sale_price: '9.90', target_sale_price_currency: 'EUR', evaluate_rate: '96%', lastest_volume: 900,
    product_main_image_url: 'https://ae01.alicdn.com/a.jpg', promotion_link: `https://s.click.aliexpress.com/s/${id}`,
  }));
  return { [`${(q.get('method') ?? '').replace(/\./g, '_')}_response`]: { resp_result: { resp_code: 200, result: { products: { product: list } } } } };
}

const realFetch = globalThis.fetch;
const env = { ...process.env };
before(() => {
  process.env.DATABASE_URL = 'postgres://user:pass@ep-fake.localhost.test/db';
  delete process.env.NEON_DATABASE_URL;
  process.env.CRON_SECRET = 'cron-secret';
  process.env.ADMIN_TOKEN = 'admin-secret';
  globalThis.fetch = (async (input: any, init: any) => {
    const url = String(input?.url ?? input);
    if (url.includes('aliexpress.com')) return new Response(JSON.stringify(aliAnswer(url)));
    if (url.endsWith('/sql')) {
      if (dbDown) return new Response(JSON.stringify({ message: 'down' }), { status: 500 });
      const { query, params } = JSON.parse(init.body);
      return new Response(JSON.stringify(neonAnswer(query, params ?? [])));
    }
    return new Response('{}');
  }) as typeof fetch;
});
after(() => { globalThis.fetch = realFetch; process.env = env; });
beforeEach(() => { copies = new Map(); wantedWrites = []; aliCalls = []; queries = []; dbDown = false; });
afterEach(() => { delete process.env.PDP_LIVE_FIRST; });

const settled = () => new Promise((r) => { setTimeout(r, 80); });
const router: any = { route: '/', pathname: '/', query: {}, asPath: '/', push: async () => true, replace: async () => true, prefetch: async () => undefined, events: { on() {}, off() {}, emit() {} }, isReady: true };

function html(Page: any, props: any): string {
  let head: any[] = [];
  const manager: any = { mountedInstances: new Set(), updateHead: (h: any[]) => { head = h; } };
  const body = renderToStaticMarkup(
    createElement(RouterContext.Provider, { value: router }, createElement(HeadManagerContext.Provider, { value: manager }, createElement(Page, props))),
  );
  return body + JSON.stringify(head.map((h) => h?.props ?? h));
}

async function open(id: string, ua: string, region = 'eu') {
  const headers: Record<string, string> = {};
  const res = { once: () => {}, setHeader: (k: string, v: string) => { headers[k] = v; }, getHeader() {}, statusCode: 200 };
  const out: any = await getServerSideProps({ req: { headers: { 'user-agent': ua }, cookies: {} }, res, query: {}, params: { region, id }, resolvedUrl: '/' } as any);
  await settled();
  const props = await out.props;
  return { props, page: props ? html(ProductPage, props) : '', cache: headers['Cache-Control'] };
}

async function call(handler: any, req: object) {
  const out = { status: 200, body: '', location: '', headers: {} as Record<string, unknown> };
  const res: any = {
    setHeader: (k: string, v: unknown) => { out.headers[k] = v; return res; }, status: (c: number) => { out.status = c; return res; },
    send: (b: string) => { out.body += b; return res; }, json: (b: unknown) => { out.body += JSON.stringify(b); return res; },
    redirect: (c: number, to: string) => { out.status = c; out.location = to; return res; },
  };
  await handler({ method: 'GET', headers: {}, query: {}, ...req }, res);
  await settled();
  return out;
}

test('a page with a saved copy asks AliExpress nothing and is the same for a person, a crawler and an assistant', async () => {
  save('1005000000000011', 2);
  const [person, crawler, assistant] = [await open('1005000000000011', CHROME), await open('1005000000000011', GOOGLEBOT), await open('1005000000000011', CHATGPT)];
  assert.deepEqual(aliCalls, []);
  assert.match(person.page, /12\.50/);
  assert.match(person.page, /Price (checked (today|yesterday)|last checked on)/);
  assert.match(person.page, /&quot;12\.50&quot;|\\"price\\":\\"12\.50\\"/);
  assert.equal(crawler.page, person.page);
  assert.equal(assistant.page, person.page);
  assert.deepEqual(wantedWrites, [], 'a price two hours old is not due');
});

test('the .md twin and an assistant landing use the copy too, and a stored price is never recorded as a reading', async () => {
  save('1005000000000012', 2);
  const md = await call(markdown, { headers: { 'user-agent': CHATGPT }, query: { region: 'eu', id: '1005000000000012' } });
  assert.match(md.body, new RegExp(`- Price last checked on ${new Date(Date.now() - 2 * HOUR).toISOString().slice(0, 10)}\\n- Price: 12\\.50 EUR`));
  assert.doesNotMatch(md.body, /Price today|may have changed/);
  const landed = await call(watch, { method: 'POST', headers: { authorization: 'Bearer cron-secret' }, query: { region: 'eu', id: '1005000000000012', src: 'chatgpt' } });
  assert.equal(landed.status, 200);
  assert.deepEqual(aliCalls, []);
  assert.ok(!queries.some((q) => q.includes('INSERT INTO product_volume_snapshots') || q.includes('INSERT INTO swept_prices')));
});

test('a product nobody saved, or a database that is down, goes the live way as before', async () => {
  const fresh = await open('1005000000000021', CHROME);
  assert.ok(aliCalls.includes('aliexpress.affiliate.productdetail.get'));
  assert.match(fresh.page, /Live garlic press/);
  assert.match(fresh.page, /9\.90/);
  assert.doesNotMatch(fresh.page, /Price checked|last checked on/);
  assert.ok(queries.some((q) => q.includes('INSERT INTO product_copies')), 'the answer becomes its copy');
  dbDown = true;
  assert.match((await open('1005000000000022', CHROME)).page, /Live garlic press/);
});

test('an old price is dated, is no offer to search engines, and marks the product once', async () => {
  save('1005000000000031', 50);
  const first = await open('1005000000000031', CHROME);
  await open('1005000000000031', CHROME);
  await open('1005000000000031', GOOGLEBOT);
  assert.deepEqual(aliCalls, []);
  assert.deepEqual(wantedWrites, [{ id: '1005000000000031', region: 'eu', rank: WANTED.visitor }]);
  assert.match(first.page, /Price last checked on \w+ \d+|Price last checked on \d+ \w+/);
  assert.doesNotMatch(first.page, /on AliExpress now/);
  assert.match(first.page, /12\.50/);
  assert.doesNotMatch(first.page, /@type\\?":\\?"Offer|priceValidUntil|\\"price\\":/);
  assert.match(first.cache, /s-maxage=60,/);
  const md = await call(markdown, { headers: { 'user-agent': CHROME }, query: { region: 'eu', id: '1005000000000031' } });
  assert.match(md.body, /so it may have changed since/);
});

test('a price between a day and 36 hours old is current, cached as a price page, and marked for the next sweep', async () => {
  save('1005000000000041', 30);
  const seen = await open('1005000000000041', GOOGLEBOT);
  assert.match(seen.page, /priceValidUntil/);
  assert.match(seen.page, /Price (checked yesterday|last checked on)/);
  assert.equal(seen.cache, PRICE_PAGE_CACHE);
  assert.deepEqual(wantedWrites.map((w) => w.rank), [WANTED.crawler]);
  await open('1005000000000041', CHROME);
  assert.deepEqual(wantedWrites.map((w) => w.rank), [WANTED.crawler, WANTED.visitor], 'a person after a crawler raises it');
});

test('a visited copy with a fresh price is still marked once its content is a week old', async () => {
  save('1005000000000042', 1, 8 * 24);
  await open('1005000000000042', CHROME);
  assert.equal(wantedWrites.length, 1);
});

test('a buy click marks the product first in line and still redirects; a crawler does neither', async () => {
  const query = { id: '1005000000000051', region: 'eu' };
  const click = await call(go, { headers: { 'user-agent': CHROME, 'sec-fetch-site': 'same-origin', referer: 'https://www.tryshopli.com/eu/product/1005000000000051', host: 'www.tryshopli.com' }, query });
  assert.equal(click.status, 302);
  assert.deepEqual(wantedWrites, [{ id: '1005000000000051', region: 'eu', rank: WANTED.click }]);
  assert.equal((await call(go, { headers: { 'user-agent': GOOGLEBOT }, query })).status, 403);
  assert.equal(wantedWrites.length, 1);
});

test('a Hebrew page takes its written title and keeps the listing title beside it', async () => {
  save('1005000000000061', 2, 2, { title: 'כותש שום עיתונות', currency: 'ILS' }, 'il');
  const { props, page } = await open('1005000000000061', CHROME, 'il');
  assert.equal(props.product.title, 'כותש שום');
  assert.equal(props.product.originalTitle, 'כותש שום עיתונות');
  assert.match(page, /המחיר נבדק/);
});

test('PDP_LIVE_FIRST=1 asks AliExpress even when a copy exists', async () => {
  save('1005000000000071', 50);
  process.env.PDP_LIVE_FIRST = '1';
  const { page } = await open('1005000000000071', CHROME);
  assert.ok(aliCalls.length > 0);
  assert.match(page, /Live garlic press/);
  assert.deepEqual(wantedWrites, []);
});

test('"today" is only said when it stays true while the page is cached, and every language has its line', () => {
  const at = (iso: string) => Date.parse(iso);
  assert.equal(priceCheckedLine('2026-12-23T08:00:00Z', 'en', at('2026-12-23T12:00:00Z')), 'Price checked today');
  assert.equal(priceCheckedLine('2026-12-23T08:00:00Z', 'en', at('2026-12-23T23:30:00Z')), 'Price last checked on Dec 23');
  assert.equal(priceCheckedLine('2026-12-22T23:00:00Z', 'en', at('2026-12-23T12:00:00Z')), 'Price checked yesterday');
  assert.equal(priceCheckedLine('2026-12-22T23:00:00Z', 'en', at('2026-12-23T23:30:00Z')), 'Price last checked on Dec 22');
  assert.equal(priceCheckedLine('2026-12-22T03:00:00Z', 'en', at('2026-12-23T20:00:00Z')), 'Price last checked on Dec 22', 'too old to call current');
  assert.equal(priceCheckedLine('2026-12-21T08:00:00Z', 'en', at('2026-12-23T12:00:00Z')), 'Price last checked on Dec 21');
  assert.equal(priceCheckedLine(undefined, 'en'), null);
  const lines = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'].map((l) => priceCheckedLine('2026-12-23T08:00:00Z', l, at('2026-12-23T12:00:00Z')));
  assert.equal(new Set(lines).size, 7);
});

test('the sweep asks for clicked, then visitors\', then crawlers\' products, then the rest', async () => {
  let text = '';
  const list = [['1', 'us'], ['2', 'de'], ['3', 'us'], ['4', 'fr']];
  const due = await pricesDue(async (s: TemplateStringsArray) => { text = s.join('?'); return list.map(([product_id, region]) => ({ product_id, region })); }, 10);
  assert.ok(WANTED.click > WANTED.visitor && WANTED.visitor > WANTED.crawler);
  assert.match(text, /ORDER BY w\.rank DESC NULLS LAST, p\.read/);
  assert.match(text, /w\.wanted_at > p\.read/);
  assert.doesNotMatch(text, /commission/i);
  assert.deepEqual(batchByRegion(due, 20).map((b) => b.region), ['us', 'de', 'fr']);
});

test('the admin page and its data refuse a caller without the token, with no numbers in the body', async () => {
  for (const headers of [{}, { 'x-admin-token': 'wrong-secret' }]) {
    const refused = await call(adminCalls, { headers });
    assert.equal(refused.status, 401);
    assert.equal(refused.body, '{"error":"Unauthorized"}');
    assert.equal(refused.headers['Cache-Control'], 'private, no-store');
  }
  assert.deepEqual(queries, [], 'nothing is read before the check');
  assert.doesNotMatch(html(AdminCallsPage, { signedIn: false }), /<table|refused|productdetail/i);
  assert.equal((await call(adminCalls, { headers: { 'x-admin-token': 'admin-secret' } })).status, 401, 'the token alone is not enough');
  const allowed = await call(adminCalls, { headers: {}, cookies: { [SESSION_COOKIE]: 'a'.repeat(43) } });
  assert.equal(allowed.status, 200);
  assert.equal(JSON.parse(allowed.body).days.length, 2);
});
