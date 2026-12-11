import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProductRef, resolveShortLink, priceCheck, agentProduct } from '../lib/agent';
import { handleMcp, type McpTool } from '../lib/mcp';
import { productMarkdown } from '../lib/product-markdown';
import { offsiteClickEvents } from '../lib/offsite-click';

const ID = '1005012466633371';

test('product refs: ids, item urls, query-param ids and share links; everything else refused', () => {
  assert.deepEqual(parseProductRef(ID), { id: ID });
  assert.deepEqual(parseProductRef(`https://www.aliexpress.com/item/${ID}.html?spm=a2g0o`), { id: ID });
  assert.deepEqual(parseProductRef(`Look at this! https://he.aliexpress.com/item/${ID}.html`), { id: ID });
  assert.deepEqual(parseProductRef(`aliexpress.us/item/${ID}.html`), { id: ID });
  assert.deepEqual(parseProductRef(`https://m.aliexpress.com/p/detail?productId=${ID}`), { id: ID });
  assert.deepEqual(parseProductRef('https://a.aliexpress.com/_mKx1y2Z'), { shortUrl: 'https://a.aliexpress.com/_mKx1y2Z' });
  for (const bad of ['', '123', 'https://evil.com/item/1005012466633371.html', 'https://aliexpress.com.evil.com/x', 'http://a.aliexpress.com/_x', 'javascript:alert(1)']) {
    assert.equal(parseProductRef(bad), null, bad);
  }
});

function fakeFetch(map: Record<string, { location?: string; body?: string }>) {
  const asked: string[] = [];
  const impl = (async (url: string) => {
    asked.push(url);
    const hit = map[url];
    if (!hit) throw new Error('unexpected fetch ' + url);
    return new Response(hit.body ?? '', { status: hit.location ? 302 : 200, headers: hit.location ? { location: hit.location } : {} });
  }) as unknown as typeof fetch;
  return { impl, asked };
}

test('share links resolve through AliExpress hops only', async () => {
  const ok = fakeFetch({
    'https://a.aliexpress.com/_abc': { location: 'https://s.click.aliexpress.com/e/_def' },
    'https://s.click.aliexpress.com/e/_def': { location: 'https://www.aliexpress.com/item/3256807337104119.html?x=1' },
    'https://www.aliexpress.com/item/3256807337104119.html?x=1': { location: `https://he.aliexpress.com/item/${ID}.html?x=1` },
  });
  assert.equal(await resolveShortLink('https://a.aliexpress.com/_abc', ok.impl), ID);

  const evil = fakeFetch({ 'https://a.aliexpress.com/_bad': { location: 'http://169.254.169.254/latest' } });
  assert.equal(await resolveShortLink('https://a.aliexpress.com/_bad', evil.impl), null);
  assert.deepEqual(evil.asked, ['https://a.aliexpress.com/_bad']);

  const landing = fakeFetch({
    'https://a.aliexpress.com/_land': { location: 'https://best.aliexpress.com/' },
    'https://best.aliexpress.com/': { body: `<a href="https://www.aliexpress.com/item/${ID}.html">` },
  });
  assert.equal(await resolveShortLink('https://a.aliexpress.com/_land', landing.impl), null);
});

const product = {
  id: ID, sku: '', title: 'Office chair', price: 80, originalPrice: 160, currency: 'GBP', imageUrl: 'https://ae01.alicdn.com/x.jpg', images: [],
  affiliateLink: 'https://s.click.aliexpress.com/e/_tracked', rating: 95, reviewCount: 0, volume: 1200, category: '', categoryPath: '',
  shopName: 'Shop', shopId: '1', discount: '50%', commissionRate: 7, freeShipping: false,
};

test('agent output never carries the raw tracked link', () => {
  const out = agentProduct(product, 'uk');
  assert.ok(!JSON.stringify(out).includes('"https://s.click'));
  assert.equal(out.buyUrl, `https://www.tryshopli.com/api/go?id=${out.id}&src=agent&pid=${out.id}&region=uk`);
  assert.ok(out.url.includes('utm_source=shopli-agent'));
});

test('price check: verdict from history, watch called, not-found and bad input', async () => {
  const history = ['2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'].map((day) => ({ day, price: 100, volume: 1000 }));
  const watched: string[] = [];
  const deps = { getProduct: async () => product, getHistory: async () => history, watch: async (id: string) => { watched.push(id); } };
  const r = await priceCheck(`https://www.aliexpress.com/item/${ID}.html`, 'uk', deps);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.product.verdict!.kind, 'good');
    assert.equal(r.product.verdict!.usualPrice, 100);
  }
  assert.deepEqual(watched, [ID]);
  const missing = await priceCheck(ID, 'uk', { ...deps, getProduct: async () => null });
  assert.equal(missing.ok, false);
  assert.equal((await priceCheck('https://evil.com', 'uk', deps)).ok, false);
});

const echo: McpTool = { name: 'echo', title: 'Echo', description: 'd', inputSchema: { type: 'object' }, run: async (a) => ({ ok: true, a }) };
const info = { name: 't', title: 'T', version: '1', instructions: 'i' };

test('mcp: initialize negotiates, notifications get no reply, tools list and call, errors are JSON-RPC', async () => {
  const init: any = await handleMcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, [echo], info);
  assert.equal(init.result.protocolVersion, '2025-06-18');
  const unknown: any = await handleMcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '1999-01-01' } }, [echo], info);
  assert.equal(unknown.result.protocolVersion, '2025-11-25');
  assert.equal(await handleMcp({ jsonrpc: '2.0', method: 'notifications/initialized' }, [echo], info), null);
  const list: any = await handleMcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, [echo], info);
  assert.deepEqual(list.result.tools.map((t: any) => t.name), ['echo']);
  const call: any = await handleMcp({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'echo', arguments: { x: 1 } } }, [echo], info);
  assert.equal(call.result.isError, false);
  assert.deepEqual(call.result.structuredContent, { ok: true, a: { x: 1 } });
  const bad: any = await handleMcp({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'nope' } }, [echo], info);
  assert.equal(bad.error.code, -32602);
  const batch: any = await handleMcp([{ jsonrpc: '2.0', id: 5, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/x' }], [echo], info);
  assert.equal(batch.length, 1);
});

test('product markdown: rating, category, dated review excerpts and a check date', () => {
  const out = productMarkdown('uk', { ...agentProduct({ ...product, categoryPath: 'Furniture > Office Furniture' }, 'uk') }, [], {
    productId: ID, averageStars: 4.9, ratingCount: 163, writtenCount: 97, histogram: { 5: 154, 4: 8, 3: 1, 2: 0, 1: 0 }, countries: ['ES'], fetchedAt: '',
    reviews: [{ id: '1', stars: 5, text: 'Easy to   assemble.', country: 'ES', date: '04 Aug 2026', variant: '', photos: [], helpful: 0 }],
  }, new Date('2026-11-29T10:00:00Z'));
  assert.match(out, /- Checked: 2026-11-29/);
  assert.match(out, /4\.9 of 5 from 163 ratings/);
  assert.match(out, /- Category: Furniture > Office Furniture/);
  assert.match(out, /> ★★★★★ Easy to assemble\. \(buyer in ES, 04 Aug 2026\)/);
  assert.doesNotMatch(productMarkdown('uk', agentProduct(product, 'uk'), []), /What buyers say|Category:/);
});

test('agent buy links say they came from an agent, and an off-site click becomes one affiliate_click in each sink', () => {
  assert.match(agentProduct(product, 'uk').buyUrl!, new RegExp(`&src=agent&pid=${ID}&region=uk$`));
  const { growthRadar, posthog } = offsiteClickEvents({ via: 'agent', productId: ID, region: 'uk', linkHost: 's.click.aliexpress.com' });
  assert.equal(growthRadar.batch[0].event, 'growth:affiliate_click');
  assert.equal(growthRadar.batch[0].props.placement, 'offsite_agent');
  assert.equal(posthog.event, 'affiliate_click');
  assert.equal(posthog.distinct_id, growthRadar.batch[0].distinct_id);
});
