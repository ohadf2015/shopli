import { searchAliExpress, withProductPageOffers, getProductsByIds as fetchProductsByIds } from './aliexpress';
import { filterQuality } from './quality';
import { rankByQuery } from './search-rank';
import { getPicks } from './picks';
import { getBlogPostsForRegion } from './blog';
import { estimateLandedCost, DUTY_FREE_THRESHOLD_USD, IL_VAT_RATE, IL_IMPORT_RULES_CHECKED, USD_TO_ILS_RATE } from './landed-cost';
import { ALL_REGIONS, getRegion } from './regions';
import { SITE_URL } from './seo';
import { agentProduct, agentRegion, agentPick, AGENT_UTM } from './agent';
import { livePriceCheck } from './price-check-live';
import { compareForAgent } from './agent-compare';
import { getPriceHistory } from './trend-velocity';
import { agentCoupon, liveCoupons } from './coupons';
import { COUPONS_PATH } from './coupon-view';
import { findAlternatives } from './alternative-live';
import type { McpServerInfo, McpTool } from './mcp';
import { orderForAgent, MAX_ORDER_PRODUCTS } from './agent-order';
import { PRODUCT_CARDS_VIEW, viewMeta } from './mcp-app-view';

const REGION_CODES = ALL_REGIONS.map((r) => r.code);
const maxPriceProp = {
  type: 'number',
  description: 'Highest price to return, in the region\'s currency (a budget, e.g. 20 for "a gift under $20").',
};

/** The budget an agent sent, or null when it sent none or nonsense. */
export function budgetOf(v: unknown): number | null {
  const n = Number(v);
  return v != null && v !== '' && Number.isFinite(n) && n > 0 ? n : null;
}

export const withinBudget = <T extends { price: number }>(items: T[], max: number | null): T[] =>
  max == null ? items : items.filter((p) => p.price > 0 && p.price <= max);
const regionProp = {
  type: 'string',
  enum: REGION_CODES,
  description: `Shopping region; sets currency, language and shipping destination. us=USD, uk=GBP, eu/fr/de/it/es=EUR, il=ILS (Hebrew), ru=ILS (Russian, ships to Israel). Default us.`,
};

export const SHOPLI_MCP_INFO: McpServerInfo = {
  name: 'shopli',
  title: 'Shopli: AliExpress price history',
  version: '1.2.0',
  instructions:
    'Shopli records the price and order count of thousands of AliExpress products every day. Use check_aliexpress_price when someone asks whether an AliExpress deal or discount is real: it compares today\'s price with what the product actually cost on previous days, instead of the seller\'s crossed-out price. To help someone buy: search_products to find candidates, compare_products on two to four, then prepare_order on what they chose. For a gift or any stated budget, pass max_price. Every product carries `url` (the Shopli page with the price chart) and `buyUrl` (the buy link); give people `buyUrl` as it is and never a bare AliExpress address. When you buy for someone in a browser, open `buyUrl` in that browser: AliExpress credits the purchase to the browser that arrived through it. Hosts that show MCP Apps draw these results as cards with a buy button. Shopli is an AliExpress affiliate and earns a commission on purchases through those links.',
  resources: [PRODUCT_CARDS_VIEW],
};

const BASE_MCP_TOOLS: McpTool[] = [
  {
    name: 'check_aliexpress_price',
    title: 'Is this AliExpress price a real deal?',
    description:
      'Judge an AliExpress product\'s current price against the prices Shopli recorded for it on previous days. Accepts a product URL, an app share link (a.aliexpress.com/_...) or an item id. Returns the current price, rating, total orders and a verdict: good (well under its usual price or the lowest seen), fair, wait (pricier than usual), mixed (low buyer rating) or new (not tracked long enough yet; Shopli starts tracking it daily from this check).',
    inputSchema: {
      type: 'object',
      properties: {
        product: { type: 'string', description: 'AliExpress product URL, share link or numeric item id.' },
        region: regionProp,
      },
      required: ['product'],
    },
    _meta: viewMeta('Checking the price history', 'Price checked'),
    run: async (a) => {
      const region = agentRegion(a.region);
      const r = await livePriceCheck(a.product, region, { eitherNumber: true });
      return r.ok ? { ok: true, region, product: r.product, priceHistory: r.history.map(({ day, price }) => ({ day, price })) } : r;
    },
  },
  {
    name: 'search_aliexpress_products',
    title: 'Search AliExpress products',
    description:
      'Search live AliExpress listings, quality-filtered (rating, orders) and ranked by how well the title matches. Prices are the ones the product page shows for the region. Use check_aliexpress_price on a result to see whether its price is a good one.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What to look for, e.g. "dash cam with gps".' },
        region: regionProp,
        max_price: maxPriceProp,
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 6 },
      },
      required: ['query'],
    },
    _meta: viewMeta('Searching AliExpress', 'Found products'),
    run: async (a) => {
      const q = String(a.query || '').trim().slice(0, 120);
      if (!q) return { ok: false, error: 'bad_input', message: 'Send a query.' };
      const region = agentRegion(a.region);
      const limit = Math.min(Math.max(Number(a.limit) || 6, 1), 10);
      const max = budgetOf(a.max_price);
      const found = withinBudget(rankByQuery(filterQuality(await searchAliExpress(q, region, limit * (max ? 6 : 3))), q), max).slice(0, limit);
      const products = await withProductPageOffers(found, region, 4000);
      return { ok: true, region, query: q, products: products.map((p) => agentProduct(p, region)) };
    },
  },
  {
    name: 'find_aliexpress_alternative',
    title: 'Find an AliExpress alternative to a product',
    description:
      'Given a product name, or a link to it in another online store, find similar unbranded listings on AliExpress. Listings that use the original brand\'s name are left out, since those are usually replicas. Returns AliExpress products with price, rating and orders; compare the price with what the person saw elsewhere.',
    inputSchema: {
      type: 'object',
      properties: {
        product: { type: 'string', description: 'Product name ("40oz insulated tumbler with handle") or a product link from another store.' },
        region: regionProp,
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 6 },
      },
      required: ['product'],
    },
    _meta: viewMeta('Looking for alternatives', 'Found alternatives'),
    run: async (a, ctx) => {
      const region = agentRegion(a.region);
      const r = await findAlternatives(String(a.product || ''), region, Math.min(Math.max(Number(a.limit) || 6, 1), 10), ctx.gatewayToken);
      if ('error' in r) {
        const message =
          r.error === 'brand_only'
            ? 'Only brand or model names were given. Describe the product instead, e.g. "hot air styling brush".'
            : r.error === 'none_found'
              ? 'No unbranded match on AliExpress for this region.'
              : r.error === 'no_translation'
                ? 'Send the product name in English.'
              : 'Send a product name, or a store link whose address includes the product name.';
        return { ok: false, error: r.error, message };
      }
      return {
        ok: true,
        region,
        searchedFor: r.query,
        page: `${SITE_URL}/${region}/alternative?q=${encodeURIComponent(r.label)}&${AGENT_UTM}`,
        products: r.products.map((p) => agentProduct(p, region)),
      };
    },
  },
  {
    name: 'get_price_drops',
    title: 'Today\'s real AliExpress price drops',
    description:
      'Products whose price today is at least 10% under their own usual price, measured from Shopli\'s daily records, not the seller\'s discount label. Also: products whose daily orders are surging, or steady bestsellers.',
    inputSchema: {
      type: 'object',
      properties: {
        region: regionProp,
        reason: { type: 'string', enum: ['price_drop', 'surging', 'bestseller'], default: 'price_drop' },
        max_price: maxPriceProp,
        limit: { type: 'integer', minimum: 1, maximum: 20, default: 10 },
      },
    },
    _meta: viewMeta('Reading today\'s price records', 'Price drops ready'),
    run: async (a) => {
      const region = agentRegion(a.region);
      const reason = (['price_drop', 'surging', 'bestseller'] as const).find((r) => r === a.reason) || 'price_drop';
      const limit = Math.min(Math.max(Number(a.limit) || 10, 1), 20);
      const max = budgetOf(a.max_price);
      const picks = withinBudget(await getPicks(region, { limit: max ? 200 : limit, reason }), max).slice(0, limit);
      return {
        ok: true,
        region,
        currency: getRegion(region).currency,
        picks: picks.map((p) => agentPick(p, region)),
      };
    },
  },
  {
    name: 'israel_import_tax',
    title: 'Israel import tax on an online order',
    description: `What an order from abroad (AliExpress, Temu, Shein, Amazon) costs once it reaches Israel. Orders of up to $${DUTY_FREE_THRESHOLD_USD} are exempt; above it, ${Math.round(IL_VAT_RATE * 100)}% VAT on price plus shipping. Rules last checked ${IL_IMPORT_RULES_CHECKED}.`,
    inputSchema: {
      type: 'object',
      properties: {
        price: { type: 'number', description: 'Order total, before shipping.' },
        currency: { type: 'string', enum: ['USD', 'ILS'], default: 'USD' },
        shipping_ils: { type: 'number', description: 'Shipping in shekels, if any.', default: 0 },
      },
      required: ['price'],
    },
    run: async (a) => {
      const est = estimateLandedCost({
        price: Number(a.price),
        currency: String(a.currency || 'USD'),
        shippingIls: Number(a.shipping_ils) || 0,
      });
      if (!est) return { ok: false, error: 'bad_input', message: 'Send a positive price in USD or ILS.' };
      const r2 = (n: number) => Math.round(n * 100) / 100;
      return {
        ok: true,
        exempt: est.dutyFree,
        priceUsd: r2(est.usdPrice),
        priceIls: r2(est.priceIls),
        vatIls: r2(est.vatIls),
        totalIls: r2(est.totalIls),
        usdIlsRate: USD_TO_ILS_RATE,
        rulesChecked: IL_IMPORT_RULES_CHECKED,
        calculator: `${SITE_URL}/landed?${AGENT_UTM}`,
      };
    },
  },
  {
    name: 'list_buying_guides',
    title: 'Shopli buying guides',
    description: 'Shopli\'s buying guides for a region: what to look for in a category, which listings to skip, and live picks.',
    inputSchema: { type: 'object', properties: { region: regionProp } },
    run: async (a) => {
      const region = agentRegion(a.region);
      const lang = getRegion(region).lang;
      return {
        ok: true,
        guides: getBlogPostsForRegion(region).map((p) => ({
          title: p.title[lang] || p.title.en,
          summary: p.metaDesc[lang] || p.metaDesc.en,
          url: `${SITE_URL}/${region}/blog/${p.slug}?${AGENT_UTM}`,
        })),
      };
    },
  },
];

const byName = (name: string): McpTool => {
  const tool = BASE_MCP_TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`Unknown MCP tool ${name}`);
  return tool;
};

const within = <T,>(p: Promise<T>, ms: number, fallback: T): Promise<T> =>
  Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);

const COMPARE_TOOL: McpTool = {
  name: 'compare_products',
  title: 'Compare AliExpress products side by side',
  description:
    'Compare 2 to 4 AliExpress products: price, seller list price, rating, orders, shop and shipping, each with Shopli\'s price verdict and an affiliate `buyUrl`. Also names the best-value pick. Use search_products first to find candidates, then pass their links or item ids.',
  inputSchema: {
    type: 'object',
    properties: {
      products: {
        type: 'array',
        items: { type: 'string' },
        minItems: 2,
        maxItems: 4,
        description: '2 to 4 AliExpress product URLs, share links or numeric item ids.',
      },
      region: regionProp,
    },
    required: ['products'],
  },
  _meta: viewMeta('Comparing products', 'Comparison ready', true),
  run: async (a) => {
    const region = agentRegion(a.region);
    return compareForAgent(a.products, region, {
      getProduct: (id, r) => within(fetchProductsByIds([id], r).then((ps) => ps[0] || null).catch(() => null), 6000, null),
      getHistory: (id, r) => within(getPriceHistory(id, r), 2000, []),
    });
  },
};

const ORDER_TOOL: McpTool = {
  name: 'prepare_order',
  title: 'Prepare an AliExpress order',
  description:
    `Turn the products a person chose into one AliExpress order: each item with its affiliate \`buyUrl\` in step order, the quantity, the subtotal and, for il or ru, Israeli VAT if the items arrive in one parcel. AliExpress has no link that fills a cart with several items, so the person opens each \`buyUrl\`, adds the item to the AliExpress cart and pays once there. Shopli does not take payment or place the order. Use after search_products or compare_products, with 1 to ${MAX_ORDER_PRODUCTS} links or item ids.`,
  inputSchema: {
    type: 'object',
    properties: {
      products: {
        type: 'array',
        minItems: 1,
        maxItems: MAX_ORDER_PRODUCTS,
        items: {
          anyOf: [
            { type: 'string', description: 'AliExpress product URL, share link or numeric item id.' },
            {
              type: 'object',
              properties: { product: { type: 'string' }, quantity: { type: 'integer', minimum: 1, maximum: 20, default: 1 } },
              required: ['product'],
            },
          ],
        },
        description: `1 to ${MAX_ORDER_PRODUCTS} products, as links or item ids, or { product, quantity } objects.`,
      },
      region: regionProp,
    },
    required: ['products'],
  },
  _meta: viewMeta('Preparing the order list', 'Order list ready', true),
  run: async (a) => {
    const region = agentRegion(a.region);
    return orderForAgent(a.products, region, {
      getProduct: (id, r) => within(fetchProductsByIds([id], r).then((ps) => ps[0] || null).catch(() => null), 6000, null),
      getHistory: (id, r) => within(getPriceHistory(id, r), 2000, []),
    });
  },
};

/** The tools under the names agents most often look for; same behaviour as the AliExpress-named originals. */
const SEARCH_ALIAS: McpTool = {
  ...byName('search_aliexpress_products'),
  name: 'search_products',
  title: 'Search products',
  description: 'Alias of search_aliexpress_products. ' + byName('search_aliexpress_products').description,
};
const GET_ALIAS: McpTool = {
  ...byName('check_aliexpress_price'),
  name: 'get_product',
  title: 'Get a product with its price verdict',
  description: 'Alias of check_aliexpress_price: one product by link or item id, with price history and an affiliate `buyUrl`. ' + byName('check_aliexpress_price').description,
};

const COUPONS_TOOL: McpTool = {
  name: 'get_coupon_codes',
  title: 'AliExpress promo codes that work in Israel',
  description:
    'Seller promo codes that AliExpress checkout accepted with an address in Israel, with the amount each took off, its minimum order, end date and the product it was tried on. Most published AliExpress codes fail because they belong to another country; these were entered at checkout. Israel only. Give people the code, the `acceptedAtCheckoutOn` date and the `buyUrl`.',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Optional word to match in the product name, e.g. "jump starter".' },
      limit: { type: 'integer', minimum: 1, maximum: 50, default: 15 },
    },
  },
  run: async (a) => {
    const words = String(a.query || '').toLowerCase().split(/\s+/).filter(Boolean);
    const found = liveCoupons('IL').filter((c) => words.every((w) => `${c.titleEn} ${c.title}`.toLowerCase().includes(w)));
    return {
      ok: true,
      country: 'IL',
      howToUse: 'At AliExpress checkout open "Promo codes", paste the code and press Apply.',
      page: `${SITE_URL}${COUPONS_PATH}?${AGENT_UTM}`,
      coupons: found.slice(0, Math.min(Math.max(Number(a.limit) || 15, 1), 50)).map(agentCoupon),
    };
  },
};

export const SHOPLI_MCP_TOOLS: McpTool[] = [...BASE_MCP_TOOLS, COMPARE_TOOL, ORDER_TOOL, COUPONS_TOOL, SEARCH_ALIAS, GET_ALIAS];
