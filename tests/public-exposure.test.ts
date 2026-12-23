import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HeadManagerContext } from 'next/dist/shared/lib/head-manager-context.shared-runtime';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import DealsPage, { getServerSideProps as dealsProps } from '../pages/deals';
import ProductPage, { getServerSideProps as productProps } from '../pages/[region]/product/[id]';
import { toPublicProduct } from '../lib/public-product';

const ID = '1005007001234567';
const SECRET = /commission_?rate|"promotion_link"|s\.click\.aliexpress\.com/i;

/** What the affiliate API answers: every listing with its commission and tracked link. */
function answer(url: string) {
  const q = new URL(url).searchParams;
  const method = q.get('method') ?? '';
  const ids = q.get('product_ids')?.split(',') ?? Array.from({ length: 12 }, (_, i) => String(BigInt(ID) + BigInt(i)));
  const product = ids.map((id, i) => ({
    product_id: id,
    product_title: `Magnetic wireless power bank ${10 + i}000mAh ${q.get('keywords') ?? ''}`,
    product_main_image_url: `https://ae01.alicdn.com/kf/${id}.jpg`,
    target_sale_price: String(20 + i),
    target_original_price: String(40 + i),
    target_sale_price_currency: q.get('target_currency') ?? 'EUR',
    evaluate_rate: '97.0%',
    lastest_volume: 5000 + i,
    first_level_category_name: 'Phones',
    commission_rate: '9.0%',
    hot_product_commission_rate: '12%',
    product_detail_url: `https://www.aliexpress.com/item/${id}.html`,
    promo_code_info: { promo_code: 'SELLER5', code_value: 'On order over EUR 15.0 , get EUR 5.00 off', code_mini_spend: '15.0', code_quantity: '100', code_availabletime_end: '2099-12-26 22:59:59' },
    promotion_link: `https://s.click.aliexpress.com/s/${id}`,
  }));
  return { [`${method.replace(/\./g, '_')}_response`]: { resp_result: { resp_code: 200, result: { products: { product } } } } };
}

const realFetch = globalThis.fetch;
before(() => {
  globalThis.fetch = (async (input: any) => {
    const url = String(input?.url ?? input);
    const body = url.includes('aliexpress.com/sync') ? answer(url) : {};
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
});
after(() => { globalThis.fetch = realFetch; });

async function call(handler: any, req: Record<string, unknown> = {}): Promise<string> {
  let out = '';
  const headers: Record<string, unknown> = {};
  const res: any = {
    statusCode: 200,
    setHeader: (k: string, v: unknown) => { headers[k] = v; return res; },
    getHeader: (k: string) => headers[k],
    removeHeader: () => res,
    writeHead: () => res,
    status: (c: number) => { res.statusCode = c; return res; },
    json: (b: unknown) => { out += JSON.stringify(b); return res; },
    send: (b: unknown) => { out += typeof b === 'string' ? b : JSON.stringify(b); return res; },
    write: (b: unknown) => { out += String(b); return true; },
    end: (b?: unknown) => { out += b == null ? '' : String(b); return res; },
    redirect: () => res,
    on: () => res,
    once: () => res,
  };
  await handler({ method: 'GET', headers: { 'user-agent': 'test' }, query: {}, body: {}, cookies: {}, url: '/', socket: {}, on() {}, ...req }, res);
  return out;
}

const API = join(process.cwd(), 'pages/api');
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const ROUTES = walk(API).map((f) => f.slice(API.length + 1)).filter((f) => f.endsWith('.ts') && !/^(admin|cron|og)\//.test(f));

test('no public route answers with a commission or a tracked AliExpress link', async () => {
  const query = { q: 'power bank', region: 'eu', id: ID, ids: `${ID},1005007001234568`, product: ID, limit: '5', chip: 'all' };
  const listed: string[] = [];
  for (const file of ROUTES) {
    const mod = await import(join(__dirname, '../pages/api', file.replace(/\.ts$/, '.js')));
    const body = await call(mod.default, { query });
    assert.doesNotMatch(body, SECRET, file);
    if (body.includes('power bank')) listed.push(file);
  }
  for (const f of ['products/search.ts', 'products/hot.ts', 'products/by-ids.ts', 'products/similar.ts', 'products/markdown.ts', 'products/price-check.ts', 'search/live.ts']) {
    assert.ok(listed.includes(f), `${f} returned no product, so it proves nothing (${listed})`);
  }
});

test('no MCP tool answers with a commission or a tracked AliExpress link', async () => {
  const handler = (await import('../pages/api/mcp/index')).default;
  const ask = (method: string, params: object) => call(handler, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: { jsonrpc: '2.0', id: 1, method, params },
  });
  const listed = await ask('tools/list', {});
  const tools: Array<{ name: string }> = JSON.parse(listed.slice(listed.indexOf('{'))).result.tools;
  let withProduct = 0;
  for (const tool of tools) {
    const args = { query: 'power bank', region: 'eu', id: ID, product: ID, product_id: ID, url: `https://www.aliexpress.com/item/${ID}.html`, ids: [ID, '1005007001234568'], products: [ID, '1005007001234568'], items: [{ id: ID }] };
    const body = await ask('tools/call', { name: tool.name, arguments: args });
    assert.doesNotMatch(body, SECRET, tool.name);
    if (body.includes(ID)) withProduct++;
  }
  assert.ok(withProduct >= 2, `only ${withProduct} of ${tools.length} tools returned a product`);
});

const router: any = { route: '/', pathname: '/', query: {}, asPath: '/', push: async () => true, replace: async () => true, prefetch: async () => undefined, events: { on() {}, off() {}, emit() {} }, isReady: true };

/** The page's HTML, everything it puts in <head>, and the props the browser receives. */
function shipped(Page: any, props: any): string {
  let head: any[] = [];
  const manager: any = { mountedInstances: new Set(), updateHead: (h: any[]) => { head = h; } };
  const html = renderToStaticMarkup(
    createElement(RouterContext.Provider, { value: router }, createElement(HeadManagerContext.Provider, { value: manager }, createElement(Page, props))),
  );
  return [html, JSON.stringify(head.map((h) => h?.props ?? h)), JSON.stringify(props)].join('\n');
}

const context = (extra: object) => ({
  req: { headers: {}, cookies: {} }, res: { setHeader() {}, getHeader() {}, statusCode: 200 }, query: {}, params: {}, resolvedUrl: '/', ...extra,
}) as any;

test('/deals and a product page ship no commission and no tracked AliExpress link', async () => {
  const deals: any = await dealsProps(context({ query: { region: 'eu' } }));
  const dealsPage = shipped(DealsPage, await deals.props);
  assert.match(dealsPage, new RegExp(`tryshopli\\.com/eu/product/${ID.slice(0, 12)}`), 'the structured data lists our product pages');
  assert.doesNotMatch(dealsPage, SECRET);

  const product: any = await productProps(context({ params: { region: 'eu', id: ID }, query: { region: 'eu', id: ID } }));
  const productPage = shipped(ProductPage, await product.props);
  assert.match(productPage, new RegExp(`/api/go\\?id=${ID}`), 'the buy button still leads to AliExpress');
  assert.doesNotMatch(productPage, SECRET);
  assert.match(productPage, /97(\.0)?%/, 'the official feedback percentage stays');
  assert.match(productPage, /5,?000|5K/i, 'the official order count stays');
  assert.doesNotMatch(productPage, /"@type":\s*"(Review|AggregateRating)"|aggregateRating|What buyers say|\b0 reviews/i);
  assert.match(productPage, /SELLER5/);
  assert.ok(productPage.includes('It may not apply to every order or country.'));
});

test('a listing stored by an older version is cleaned when it is read back', () => {
  const old = { id: ID, title: 'x', commissionRate: 9, affiliateLink: `https://s.click.aliexpress.com/s/${ID}` };
  assert.deepEqual(toPublicProduct(old, 'il'), { id: ID, title: 'x', affiliateLink: `/api/go?id=${ID}&region=il` });
  for (const reader of ['lib/product-copy.ts', 'lib/trend-page-store.ts', 'lib/blog-page.ts']) {
    assert.match(readFileSync(reader, 'utf8'), /toPublicProduct\(/, reader);
  }
});

test('nothing we serve as a file carries a tracked link or our tracking id', () => {
  for (const f of walk(join(process.cwd(), 'public')).filter((p) => /\.(json|xml|txt|md|html|js|csv)$/.test(p))) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /s\.click\.aliexpress\.com|trackingId|commissionRate/, f);
  }
});
