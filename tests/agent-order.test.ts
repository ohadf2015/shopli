import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderForAgent, HOW_TO_BUY, MAX_ORDER_PRODUCTS } from '../lib/agent-order';
import { SHOPLI_MCP_TOOLS, SHOPLI_MCP_INFO } from '../lib/shopli-mcp-tools';
import { handleMcp } from '../lib/mcp';
import { PRODUCT_CARDS_URI, PRODUCT_CARDS_VIEW, PRODUCT_CARDS_HTML, VIEW_TOOLS } from '../lib/mcp-app-view';
import { SITE_URL } from '../lib/seo';

const ID1 = '1005012466633371';
const ID2 = '1005007168533726';
const base = {
  id: ID1, sku: '', title: 'Desk robot', price: 30, originalPrice: 60, currency: 'USD', imageUrl: 'https://ae01.alicdn.com/x.jpg', images: [],
  affiliateLink: 'https://s.click.aliexpress.com/e/_tracked', rating: 95, reviewCount: 0, volume: 1200, category: '', categoryPath: '',
  shopName: 'Shop', shopId: '1', discount: '50%', commissionRate: 7, freeShipping: true,
};
const p2 = { ...base, id: ID2, title: 'Robot charger', price: 25, affiliateLink: '' };
const deps = { getProduct: async (id: string) => (id === ID1 ? base : id === ID2 ? p2 : null) };
const viaGo = (u: unknown) => typeof u === 'string' && u.startsWith(`${SITE_URL}/api/go?`);

test('prepare_order: items in step order, quantities add up, every buy link is the affiliate redirect', async () => {
  const r = await orderForAgent([`https://www.aliexpress.com/item/${ID1}.html`, { product: ID2, quantity: 2 }, ID1, 'nonsense'], 'us', deps);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.items.map((i) => [i.step, i.id, i.quantity]), [[1, ID1, 2], [2, ID2, 2]]);
  for (const i of r.items) assert.ok(viaGo(i.buyUrl), i.id);
  assert.equal(r.subtotal, 110);
  assert.equal(r.itemCount, 4);
  assert.equal(r.israelTax, null);
  assert.equal(r.howToBuy, HOW_TO_BUY);
  assert.deepEqual(r.notFound, ['nonsense']);
  assert.doesNotMatch(JSON.stringify(r.items.map((i) => i.buyUrl)), /https?:\/\/www\.aliexpress\.com/);
});

test('prepare_order: Israel gets VAT for one parcel, judged on the whole order', async () => {
  const cheap = await orderForAgent([ID1], 'il', deps);
  assert.ok(cheap.ok && cheap.israelTax && cheap.israelTax.exempt);
  const big = await orderForAgent([{ product: ID1, quantity: 5 }], 'il', deps);
  assert.ok(big.ok && big.israelTax && !big.israelTax.exempt && big.israelTax.vatIls > 0);
});

test('prepare_order: refuses empty or unknown input, caps the list', async () => {
  const empty = await orderForAgent([], 'us', deps);
  assert.equal(empty.ok, false);
  const gone = await orderForAgent(['1005000000000001'], 'us', deps);
  assert.ok(gone.ok === false && gone.error === 'not_found');
  const many = Array.from({ length: 15 }, (_, i) => String(1005000000000000 + i));
  const capped = await orderForAgent(many, 'us', { getProduct: async (id: string) => ({ ...base, id }) });
  assert.ok(capped.ok && capped.items.length === MAX_ORDER_PRODUCTS);
});

test('every shopping tool points at the cards view, with the ChatGPT alias; data tools do not', async () => {
  const list: any = await handleMcp({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, SHOPLI_MCP_TOOLS, SHOPLI_MCP_INFO);
  for (const t of list.result.tools) {
    const shows = VIEW_TOOLS.includes(t.name);
    assert.equal(t._meta?.ui?.resourceUri ?? null, shows ? PRODUCT_CARDS_URI : null, t.name);
    assert.equal(t._meta?.['openai/outputTemplate'] ?? null, shows ? PRODUCT_CARDS_URI : null, t.name);
  }
  for (const name of VIEW_TOOLS) assert.ok(SHOPLI_MCP_TOOLS.some((t) => t.name === name), name);
  const callable = list.result.tools.filter((t: any) => t._meta?.['openai/widgetAccessible']).map((t: any) => t.name).sort();
  assert.deepEqual(callable, ['compare_products', 'prepare_order']);
});

test('the cards view: buy buttons, safe DOM, outbound links limited to Shopli, ChatGPT metadata', () => {
  assert.match(PRODUCT_CARDS_HTML, /buyUrl/);
  assert.match(PRODUCT_CARDS_HTML, /ui\/open-link/);
  assert.match(PRODUCT_CARDS_HTML, /url\.indexOf\(SITE \+ '\/'\) !== 0/);
  assert.doesNotMatch(PRODUCT_CARDS_HTML, /innerHTML|eval\(|new Function/);
  assert.match(PRODUCT_CARDS_HTML, /Buy on AliExpress/);
  assert.match(PRODUCT_CARDS_HTML, /לקנייה באליאקספרס/);
  const meta: any = PRODUCT_CARDS_VIEW._meta;
  assert.equal(meta.ui.domain, SITE_URL);
  assert.equal(meta['openai/widgetDomain'], SITE_URL);
  assert.ok(meta['openai/widgetCSP'].redirect_domains.includes('https://s.click.aliexpress.com'));
  assert.deepEqual(meta.ui.csp.connectDomains, []);
});
