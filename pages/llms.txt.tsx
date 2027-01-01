import { GetServerSideProps } from 'next';
import { SITE_URL, SITE_NAME } from '../lib/seo';
import { getAllCollections } from '../lib/collections';
import { blogPosts, type BlogPost } from '../lib/blog';
import { comparisonServes, comparisons } from '../lib/comparisons';
import { ALL_REGIONS, getRegion } from '../lib/regions';
import { MARKETPLACE_HOW_TOS } from '../lib/landed-guide';
import { IL_VAT_RATE, DUTY_FREE_THRESHOLD_USD } from '../lib/landed-cost';
import { SHOPLI_MCP_TOOLS } from '../lib/shopli-mcp-tools';
import { mallPageCopy, mallPagePath } from '../lib/mall-page';
import { liveThemes } from '../lib/trend-themes';
import { AI_CATALOG_PATH, MCP_CARD_PATH, MCP_PATH } from '../lib/agent-discovery';

/**
 * llms.txt — the Markdown index assistants and AI crawlers read to find out
 * what a site covers without crawling 1,500 URLs.
 *
 * Generated from the same data the sitemap uses rather than checked in as a
 * static file, so adding a collection or guide can't silently leave it stale.
 */
function buildLlmsTxt(extra: BlogPost[] = []): string {
  const en = (obj: any) => obj?.en || Object.values(obj || {})[0] || '';
  const collections = getAllCollections();
  const guides = [...blogPosts.filter((p) => (p.category as string) !== 'draft'), ...extra];
  // A region-restricted post 404s under /eu, so link it where it actually lives.
  const guideUrl = (p: BlogPost) => `${SITE_URL}/${p.regions?.[0] || 'eu'}/blog/${p.slug}`;
  // Israel is the main market and the only one with its own tools, yet every
  // link below used to point at /eu. List the Hebrew pages by their Hebrew
  // titles so an assistant answering a Hebrew question can find and cite them.
  const ilGuides = guides.filter((p) => !p.regions || p.regions.includes('il'));
  const he = (obj: any) => obj?.he || en(obj);
  const regionList = ALL_REGIONS.map((r) => {
    const cfg = getRegion(r.code);
    return `${r.code} (${r.label}, ${cfg.currency})`;
  }).join(', ');

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_NAME} records the price and order count of thousands of AliExpress products every day, so it can tell whether today's price is actually low for that product or just a seller's "-60%" label. It also groups live listings into collections, comparisons and buying guides.`,
    '',
    '## About',
    '',
    `- Regions: ${regionList}. Every path is prefixed with a region code, e.g. \`${SITE_URL}/eu\` or \`${SITE_URL}/il\` (Hebrew, RTL).`,
    '- Product data comes from the AliExpress affiliate API. A product page shows the price from our last check, and when it gives the date of that check, quote the two together. Prices, ratings and availability change often.',
    `- ${SITE_NAME} is an AliExpress affiliate and earns a commission on purchases made through its outbound links. Commission does not affect which products are shown or how they are ranked.`,
    '- Not affiliated with or endorsed by Alibaba Group beyond its public affiliate programme.',
    '',
    '## Machine-readable endpoints',
    '',
    'These let an assistant look up a product for the shopper it is helping. They are not meant for bulk collection or republishing.',
    '',
    `- [Full text of every guide, comparison and collection](${SITE_URL}/llms-full.txt): one Markdown file.`,
    `- [Sitemap](${SITE_URL}/sitemap.xml?all=1): every indexable URL across all regions.`,
    `- [Sitemap as Markdown](${SITE_URL}/sitemap.md): the same pages grouped by region and kind, as a readable list.`,
    `- [Product feed](${SITE_URL}/products-feed.xml): current products in XML.`,
    `- [MCP server](${SITE_URL}${MCP_PATH}): Streamable HTTP, no sign-in. Tools: ${SHOPLI_MCP_TOOLS.map((t) => t.name).join(', ')}. Add it with \`claude mcp add --transport http shopli ${SITE_URL}${MCP_PATH}\` or any MCP client. [Server card](${SITE_URL}${MCP_CARD_PATH}), [setup page](${SITE_URL}/agents).`,
    `- [AI catalog](${SITE_URL}${AI_CATALOG_PATH}): the MCP server card, the OpenAPI contract and this file, as one JSON list. [API catalog](${SITE_URL}/.well-known/api-catalog) (RFC 9727) lists the same APIs as a linkset.`,
    `- Buy links: every product the API, MCP server and Markdown pages return carries a \`buyUrl\` on this site (\`${SITE_URL}/api/go?id=...\`). To buy for a person, open it in the browser where they will pay, theirs or the one you drive for them: AliExpress credits the purchase to the browser that arrived through it, so a bare AliExpress link, or one fetched from a server, is not credited to ${SITE_NAME}. Signing in, payment and AliExpress's human checks are for the person.`,
    `- [Price check](${SITE_URL}/api/products/price-check?product=ALIEXPRESS_URL_OR_ID&region=us): JSON. Is this AliExpress price a real deal? Today's price against the prices we recorded on previous days, with a verdict (good, fair, wait, mixed, new).`,
    `- Any product page as Markdown: add \`.md\`, e.g. \`${SITE_URL}/us/product/PRODUCT_ID.md\`. Price today, verdict, usual price and the daily price record.`,
    `- [Today's price drops](${SITE_URL}/api/products/picks?region=us&reason=price_drop): JSON, products at least 10% under their own usual price, with the ranking terms.`,
    `- [Product search](${SITE_URL}/api/products/search?q=QUERY&region=us): JSON, keyword search.`,
    `- [Similar products](${SITE_URL}/api/products/similar?id=PRODUCT_ID): JSON, related items.`,
    `- [OpenAPI description](${SITE_URL}/openapi.json) of the JSON endpoints above.`,
    '',
    '## 3D mall',
    '',
    `- [${mallPageCopy('en').title}](${SITE_URL}${mallPagePath('eu')}): ${mallPageCopy('en').description} The page answers what it is, how paying works and what it runs on.`,
    '',
    '## Buying guides',
    '',
    ...guides.map((p) => `- [${en(p.title)}](${guideUrl(p)}): ${en(p.metaDesc)}`),
    '',
    `- [Facts about Shopli](${SITE_URL}/ai-info): what Shopli is, how it earns money, who handles orders and refunds, and how to reach it, each fact quoted from the page it comes from.`,
    '',
    '## Israel (Hebrew, ILS)',
    '',
    `- [Shopli Israel](${SITE_URL}/il): Hebrew home page with live deals priced in shekels.`,
    `- [AliExpress deals this week in Israel (Hebrew): מבצעים עלי אקספרס](${SITE_URL}/il/aliexpress-deals): weekly verified price drops against each product's own usual price, products whose orders are rising, and the estimated cost delivered in Israel. Rebuilt every Sunday. Markdown: ${SITE_URL}/il/aliexpress-deals.md.`,
    `- [${mallPageCopy('he').title}](${SITE_URL}${mallPagePath('il')}): ${mallPageCopy('he').description}`,
    `- [Landed-cost calculator](${SITE_URL}/landed): the final price in Israel of an order from abroad, with VAT (${Math.round(IL_VAT_RATE * 100)}%) and the $${DUTY_FREE_THRESHOLD_USD} customs-exemption threshold.`,
    ...MARKETPLACE_HOW_TOS.map(
      (m) => `- [How to buy from ${m.nameEn} in Israel](${SITE_URL}${m.path}): shipping options, customs and VAT for orders to Israel.`
    ),
    ...ilGuides.map((p) => `- [${he(p.title)}](${SITE_URL}/il/blog/${p.slug}): ${he(p.metaDesc)}`),
    '',
    '## Comparisons',
    '',
    ...comparisons.filter((c) => comparisonServes(c, 'eu')).map((c: any) => `- [${en(c.title)}](${SITE_URL}/eu/compare/${c.slug})`),
    '',
    '## Trends right now',
    '',
    ...liveThemes('eu').map((t) => `- [${t.title.en}](${SITE_URL}/eu/trend/${t.slug}): ${t.metaDesc.en}`),
    '',
    '## Collections',
    '',
    ...collections.map((c: any) => `- [${en(c.name)}](${SITE_URL}/eu/collection/${c.slug})`),
    '',
    '## Optional',
    '',
    `- [Trending now](${SITE_URL}/eu/trending): what is selling this week.`,
    `- [Deals](${SITE_URL}/deals): current discounts.`,
    `- [Compare tool](${SITE_URL}/eu/compare): side-by-side comparison of any 2-4 AliExpress product IDs.`,
    '',
  ];

  return lines.join('\n');
}

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  const { allBlogPostsLive } = await import('../lib/blog');
  const live = await allBlogPostsLive();
  res.write(buildLlmsTxt(live.filter((p) => !blogPosts.includes(p))));
  res.end();
  return { props: {} };
};

export default function LlmsTxt() {
  return null;
}
