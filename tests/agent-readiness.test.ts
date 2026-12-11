import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { agentProduct, agentPick, agentBuyLink, agentBuyUrlById } from '../lib/agent';
import { compareForAgent } from '../lib/agent-compare';
import { handleMcp, MCP_PROTOCOL_VERSIONS } from '../lib/mcp';
import { SHOPLI_MCP_TOOLS } from '../lib/shopli-mcp-tools';
import { mcpOriginAllowed, allowedMcpOrigins } from '../lib/mcp-origin';
import { productJsonLd, productGroupJsonLd, listingProductsJsonLd, SITE_URL } from '../lib/seo';
import { homeMarkdown } from '../lib/home-markdown';
import { productMarkdown } from '../lib/product-markdown';
import { getRegion } from '../lib/regions';
import { apiCatalog, API_CATALOG_PATH } from '../lib/agent-discovery';
import { parseSitemapXml, sitemapMarkdown, sitemapSourceOrigins, PRODUCTS_PER_REGION } from '../lib/sitemap-md';

const ID1 = '1005012466633371';
const ID2 = '1005007168533726';
const TRACKED = 'https://s.click.aliexpress.com/e/_tracked';

const base = {
  id: ID1, sku: '', title: 'Office chair', price: 80, originalPrice: 160, currency: 'GBP', imageUrl: 'https://ae01.alicdn.com/x.jpg', images: [],
  affiliateLink: TRACKED, rating: 95, reviewCount: 0, volume: 1200, category: '', categoryPath: '',
  shopName: 'Shop', shopId: '1', discount: '50%', commissionRate: 7, freeShipping: false,
};

/** True for a link that goes through Shopli's /api/go redirect on the site's own host. */
const viaGo = (u: unknown) => typeof u === 'string' && u.startsWith(`${SITE_URL}/api/go?`);
/** No bare AliExpress address anywhere in the serialised output. */
const noBareAliexpress = (v: unknown) => assert.doesNotMatch(JSON.stringify(v), /https?:\/\/([a-z0-9-]+\.)*aliexpress\.(com|us|ru)\b/i);

test('buyUrl is always an /api/go link: tracked link, bare item link, placeholder or none', () => {
  for (const link of [TRACKED, `https://www.aliexpress.com/item/${ID1}.html`, '#', '', 'https://evil.example/x']) {
    const out = agentProduct({ ...base, affiliateLink: link }, 'uk');
    assert.ok(viaGo(out.buyUrl), `link ${JSON.stringify(link)} -> ${out.buyUrl}`);
    noBareAliexpress(out);
  }
  // The short by-id link, so an assistant can copy it whole; the tracked link is the fallback.
  assert.equal(agentProduct(base, 'uk').buyUrl, agentBuyUrlById(ID1, 'uk'));
  assert.ok(agentProduct(base, 'uk').buyUrl!.length < 120);
  assert.equal(agentBuyUrlById(ID1, 'uk'), `${SITE_URL}/api/go?id=${ID1}&src=agent&pid=${ID1}&region=uk`);
  assert.equal(agentBuyUrlById('not-an-id', 'uk'), null);
  assert.equal(agentBuyLink(undefined, ID1, 'us'), agentBuyUrlById(ID1, 'us'));
  assert.match(agentBuyLink(TRACKED, 'not-an-id', 'us')!, /u=https%3A%2F%2Fs\.click\.aliexpress\.com/);
});

test('get_price_drops picks carry buyUrl', () => {
  const pick = agentPick({ productId: ID1, title: 'T', price: 5, currency: 'USD', priceMedian: 8, dropPct: 37, recentPerDay: 40, rating: 96, asOf: '2026-12-06' }, 'us');
  assert.ok(viaGo(pick.buyUrl));
  assert.equal(pick.url, `${SITE_URL}/us/product/${ID1}?utm_source=shopli-agent&utm_medium=api`);
  noBareAliexpress(pick);
});

test('the MCP server lists compare_products and the search_products / get_product aliases', async () => {
  const names = SHOPLI_MCP_TOOLS.map((t) => t.name);
  for (const n of ['check_aliexpress_price', 'search_aliexpress_products', 'find_aliexpress_alternative', 'get_price_drops', 'israel_import_tax', 'list_buying_guides', 'compare_products', 'search_products', 'get_product']) {
    assert.ok(names.includes(n), n);
  }
  assert.equal(new Set(names).size, names.length, 'tool names are unique');
  const byName = (n: string) => SHOPLI_MCP_TOOLS.find((t) => t.name === n)!;
  assert.deepEqual(byName('search_products').inputSchema, byName('search_aliexpress_products').inputSchema);
  assert.deepEqual(byName('get_product').inputSchema, byName('check_aliexpress_price').inputSchema);
  const cmp: any = byName('compare_products').inputSchema;
  assert.deepEqual(cmp.required, ['products']);
  assert.equal(cmp.properties.products.minItems, 2);
  assert.equal(cmp.properties.products.maxItems, 4);
  const list: any = await handleMcp({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, SHOPLI_MCP_TOOLS, { name: 't', title: 'T', version: '1', instructions: '' });
  assert.ok(list.result.tools.every((t: any) => t.annotations.readOnlyHint));
});

const p2 = { ...base, id: ID2, title: 'Office chair B', price: 60, rating: 90, volume: 300, shopName: 'Other' };
const deps = {
  getProduct: async (id: string) => (id === ID1 ? base : id === ID2 ? p2 : null),
  getHistory: async () => [],
};

test('compare_products: every compared product and the pick carry buyUrl', async () => {
  const r = await compareForAgent([`https://www.aliexpress.com/item/${ID1}.html`, ID2, ID2], 'uk', deps);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.products.length, 2);
  for (const p of r.products) assert.ok(viaGo(p.buyUrl), p.id);
  assert.ok(r.pick && viaGo(r.pick.buyUrl));
  assert.ok(r.comparison.find((row) => row.key === 'price'));
  assert.match(r.comparePage, new RegExp(`/uk/compare\\?ids=${ID1}%2C${ID2}&utm_source=shopli-agent`));
  noBareAliexpress(r);
});

test('compare_products: refuses fewer than two products, non-AliExpress links, and unknown items', async () => {
  const one = await compareForAgent([ID1], 'us', deps);
  assert.equal(one.ok, false);
  const bad = await compareForAgent(['https://evil.example/item/1005012466633371.html', 'nope'], 'us', deps);
  assert.equal(bad.ok, false);
  const missing = await compareForAgent([ID1, '1005000000000001'], 'us', deps);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.error, 'not_found');
  const csv = await compareForAgent(`${ID1}, ${ID2}`, 'us', deps);
  assert.equal(csv.ok, true);
  const tool = SHOPLI_MCP_TOOLS.find((t) => t.name === 'compare_products')!;
  const viaRpc: any = await handleMcp({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'compare_products', arguments: { products: [ID1] } } }, [tool], { name: 't', title: 'T', version: '1', instructions: '' });
  assert.equal(viaRpc.result.isError, true);
});

test('JSON-LD: Offer.url stays the canonical, crawlable product page (Ohad 2026-12-08)', () => {
  const pdp = `${SITE_URL}/eu/product/${ID1}`;
  const ld: any = productJsonLd({ title: 'T', url: pdp, price: 3.35, currency: 'EUR', region: 'eu' });
  assert.equal(ld.url, pdp);
  assert.equal(ld.offers.url, pdp);
  // Listing pages and comparison groups keep the product page on their offers too.
  const listing: any[] = listingProductsJsonLd('L', `${SITE_URL}/eu`, 'eu', 'EUR', [{ id: ID1, title: 'T', imageUrl: '', price: 2 }]);
  assert.equal(listing.find((x) => x['@type'] === 'Product').offers.url, pdp);
  const group: any = productGroupJsonLd({ name: 'G', description: 'd', url: `${SITE_URL}/eu/compare`, products: [{ title: 'A', url: pdp, price: 1, currency: 'EUR' }, { title: 'B', url: `${SITE_URL}/eu/product/${ID2}`, price: 2, currency: 'EUR' }] });
  assert.ok(group.hasVariant.every((v: any) => v.offers.url === v.url && v.url.includes('/product/')));
  assert.ok(!/\/api\/go/.test(JSON.stringify([ld, listing, group])));
});

test('home markdown: every product line has a Buy link next to the product page', () => {
  const card = (id: string) => ({ productId: id, title: `W${id}`, imageUrl: '', price: 9.5, why: 'Usually ~€12.00', badge: '−20%', tone: 'drop' as const, stars: 4.5 });
  const copy = { h1: 'H', sub: 'S', drops: 'D', dropsSub: 'ds', sellers: 'Se', sellersSub: 'ss', finds: 'Finds', findsSub: 'fs', browse: 'Browse', howTitle: 'How', how: 'Because', asOf: 'As of', empty: 'Empty' };
  const md = homeMarkdown(
    { region: 'eu', config: getRegion('eu'), rtl: false, drops: [card(ID1), card(ID2), card('1005000000000003')], sellers: [card('1005000000000004')], chips: [], moodLinks: [], asOf: '2026-12-06', pricesChecked: true },
    copy
  );
  const productLines = md.split('\n').filter((l) => l.includes('/eu/product/'));
  assert.equal(productLines.length, 4);
  for (const l of productLines) assert.match(l, new RegExp(`\\[Buy on AliExpress\\]\\(${SITE_URL.replace(/[.]/g, '\\.')}/api/go\\?id=\\d+&src=agent`));
});

test('product markdown keeps its buy link', () => {
  const md = productMarkdown('uk', agentProduct(base, 'uk'), []);
  assert.match(md, /\[Buy on AliExpress\]\(https:\/\/[^)]+\/api\/go\?/);
});

test('MCP origin check: no Origin passes, listed browser origins pass, others are refused', () => {
  assert.equal(mcpOriginAllowed(undefined), true, 'SDKs, curl and desktop clients send no Origin');
  assert.equal(mcpOriginAllowed(''), true);
  assert.equal(mcpOriginAllowed(SITE_URL), true);
  assert.equal(mcpOriginAllowed('https://tryshopli.com'), true);
  assert.equal(mcpOriginAllowed('http://localhost:6274'), true, 'MCP Inspector');
  assert.equal(mcpOriginAllowed('http://127.0.0.1:3000'), true);
  assert.equal(mcpOriginAllowed('https://claude.ai'), true);
  assert.equal(mcpOriginAllowed('https://evil.example'), false);
  assert.equal(mcpOriginAllowed('https://tryshopli.com.evil.example'), false);
  assert.equal(mcpOriginAllowed('null'), false);
  assert.equal(mcpOriginAllowed('not a url'), false);
  const extra = allowedMcpOrigins('https://agents.example.com, junk');
  assert.equal(mcpOriginAllowed('https://agents.example.com', extra), true);
});

test('MCP negotiates 2026-07-28 and still answers older and missing versions', async () => {
  assert.ok(MCP_PROTOCOL_VERSIONS.includes('2026-07-28'));
  const info = { name: 't', title: 'T', version: '1', instructions: '' };
  const ask = async (protocolVersion?: string): Promise<any> =>
    handleMcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: protocolVersion ? { protocolVersion } : {} }, [], info);
  assert.equal((await ask('2026-07-28')).result.protocolVersion, '2026-07-28');
  assert.equal((await ask('2025-06-18')).result.protocolVersion, '2025-06-18');
  assert.equal((await ask()).result.protocolVersion, '2025-11-25');
  assert.equal((await ask('2099-01-01')).result.protocolVersion, '2025-11-25');
});

test('RFC 9727 API catalog is a linkset naming the OpenAPI contract, and is routed and advertised', async () => {
  const c: any = apiCatalog();
  assert.ok(Array.isArray(c.linkset));
  assert.ok(c.linkset.some((l: any) => l['service-desc']?.some((d: any) => d.href === `${SITE_URL}/openapi.json` && d.type === 'application/openapi+json')));
  assert.equal(API_CATALOG_PATH, '/.well-known/api-catalog');
  const cfg = require(path.join(process.cwd(), 'next.config.js')).base;
  const { beforeFiles } = await cfg.rewrites();
  assert.equal(beforeFiles.find((r: any) => r.source === '/.well-known/api-catalog')?.destination, '/api/api-catalog');
  const sitewide = (await cfg.headers()).find((h: any) => h.source === '/:path*');
  assert.match(sitewide.headers.find((h: any) => h.key === 'Link').value, /<\/\.well-known\/api-catalog>; rel="api-catalog"/);
});

test('robots.txt allows AI search bots and /mcp, and does not block training bots by default', () => {
  const robots = fs.readFileSync(path.join(process.cwd(), 'public/robots.txt'), 'utf8');
  const groups = robots.split(/\n\s*\n/).map((g) => g.split('\n').filter((l) => l && !l.startsWith('#')));
  const groupFor = (agent: string) => groups.find((g) => g.some((l) => l.toLowerCase() === `user-agent: ${agent}`.toLowerCase()));
  for (const bot of ['OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'ChatGPT-User']) {
    const g = groupFor(bot);
    assert.ok(g, bot);
    assert.ok(g!.includes('Allow: /'), bot);
    assert.ok(!g!.includes('Disallow: /'), `${bot} must not be blocked`);
    assert.ok(g!.includes('Allow: /mcp'), bot);
  }
  for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended']) {
    const g = groupFor(bot);
    assert.ok(g, bot);
    assert.ok(!g!.includes('Disallow: /'), `${bot} is allowed by default`);
  }
  for (const assistant of ['ChatGPT-User', 'Claude-User', 'Perplexity-User']) {
    assert.ok(groupFor(assistant)!.includes('Allow: /api/go'), `${assistant} may follow buy links`);
  }
  for (const crawler of ['OAI-SearchBot', 'GPTBot', '*']) assert.ok(!groupFor(crawler)!.includes('Allow: /api/go'), crawler);
  const star = groupFor('*')!;
  assert.ok(star.includes('Allow: /mcp') && star.includes('Allow: /sitemap.md') && star.includes('Allow: /api/mcp'));
  assert.match(robots, /^Sitemap: https:\/\/www\.tryshopli\.com\/sitemap\.xml$/m);
});

test('sitemap.md: groups the XML sitemap by region and kind, samples products, links the XML', () => {
  const xml = (locs: string[]) => `<urlset>${locs.map((l, i) => `<url><loc>${l.replace(/&/g, '&amp;')}</loc><lastmod>2026-12-0${(i % 9) + 1}</lastmod></url>`).join('')}</urlset>`;
  const products = Array.from({ length: PRODUCTS_PER_REGION + 5 }, (_, i) => `${SITE_URL}/eu/product/${1005000000000000 + i}`);
  const entries = parseSitemapXml(xml([`${SITE_URL}/agents`, `${SITE_URL}/eu`, `${SITE_URL}/eu/collection/cozy-winter-wear`, `${SITE_URL}/eu/blog/a-guide`, `${SITE_URL}/il/compare/x?a=1&b=2`, ...products]));
  assert.equal(entries.length, 5 + products.length);
  assert.ok(entries.some((e) => e.loc.endsWith('compare/x?a=1&b=2')), 'XML entities are decoded');
  const md = sitemapMarkdown(entries);
  assert.match(md, /^# Shopli sitemap/);
  assert.match(md, /## All regions[\s\S]*\[Agents\]\(.+\/agents\)/);
  assert.match(md, /## Region: eu/);
  assert.match(md, /### Collections[\s\S]*\[Cozy winter wear\]/);
  assert.match(md, /## Region: il[\s\S]*### Comparisons/);
  assert.equal(md.split('\n').filter((l) => l.includes('/eu/product/')).length, PRODUCTS_PER_REGION, 'sampled products only');
  assert.match(md, /5 more product pages/);
  assert.deepEqual(sitemapSourceOrigins('evil.example.com'), [SITE_URL]);
  assert.deepEqual(sitemapSourceOrigins('shopli-git-x-ohads-projects.vercel.app'), ['https://shopli-git-x-ohads-projects.vercel.app', SITE_URL]);
});

test('llms.txt source links the Markdown sitemap and the API catalog; the skill file and WebMCP component exist', () => {
  const llms = fs.readFileSync(path.join(process.cwd(), 'pages/llms.txt.tsx'), 'utf8');
  assert.match(llms, /\/sitemap\.md/);
  assert.match(llms, /\/\.well-known\/api-catalog/);
  const skill = fs.readFileSync(path.join(process.cwd(), '.agents/skills/shopli-shopping/SKILL.md'), 'utf8');
  assert.match(skill, /^---\nname: shopli-shopping\ndescription: .+\n---/);
  for (const tool of SHOPLI_MCP_TOOLS) assert.ok(skill.includes(`\`${tool.name}\``), `skill mentions ${tool.name}`);
  const webmcp = fs.readFileSync(path.join(process.cwd(), 'components/WebMcp.tsx'), 'utf8');
  assert.match(webmcp, /document as any\)\.modelContext \?\? \(navigator as any\)\.modelContext/);
  const openapi = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public/openapi.json'), 'utf8'));
  for (const p of ['price-check', 'picks', 'search', 'similar']) {
    assert.match(JSON.stringify(openapi.paths[`/api/products/${p}`]), /buyUrl/, p);
  }
});
