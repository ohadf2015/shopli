// 'unsafe-inline' on scripts: _document inlines the PostHog and GA bootstraps.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://*.posthog.com https://growthradar.app https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.aliexpress-media.com https://*.alicdn.com https://launchbuff.com https://*.google-analytics.com https://*.googletagmanager.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.posthog.com https://growthradar.app https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  "media-src 'self' blob: https://*.aliexpress-media.com",
  "worker-src 'self' blob:",
  "frame-src 'self' https://www.youtube-nocookie.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

// The admin shows shoppers' addresses: it may only talk to this site.
const ADMIN_CSP = CSP.split('; ').map((rule) => {
  if (rule.startsWith('script-src')) return "script-src 'self' 'unsafe-inline'";
  return /^(connect|img|media|frame)-src/.test(rule) ? `${rule.split(' ')[0]} 'self' data: blob:` : rule;
}).join('; ');

// Markdown listed before any text/html and not q=0: what wantsMarkdown accepts, as one header regex.
const HOME_MARKDOWN_ACCEPT = '(?!.*text/markdown\\s*;\\s*q=0(?:\\.0*)?\\s*(?:,|$))(?:(?!text/html).)*text/markdown.*';

const { fetchBoiUsdIls } = require('./lib/boi-rate');
const { endedProductRedirects } = require('./lib/ended-products');

const REGIONS = 'il|eu|us|uk|fr|de|it|es|ru';
// Points agents at the AI Catalog, llms.txt and the OpenAPI contract from every response;
// _document carries the same three as <link> tags.
const PRICE_CHECK = '/api/products/price-check';
// Shopli itself, and the AliExpress item pages the browser extension runs on: its requests carry that page's origin.
const PRICE_CHECK_ORIGIN = '(?<origin>https://(?:(?:www\\.)?tryshopli\\.com|(?:[a-z0-9-]+\\.)*aliexpress\\.(?:com|us)))';

const AGENT_LINKS = [
  '</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/json"',
  '</llms.txt>; rel="describedby"; type="text/markdown"',
  '</openapi.json>; rel="service-desc"; type="application/openapi+json"',
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
].join(', ');

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  experimental: {
    // Constrained CI runner (shared pid/thread cgroup cap): keep workers low.
    cpus: 2,
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'ae01.alicdn.com' },
      { protocol: 'https', hostname: '**.alicdn.com' },
    ],
  },
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [
      // Next's own trailing-slash redirect, minus /ingest/: posthog-js posts to /e/.
      {
        source: '/:path((?!ingest/).+)/',
        destination: '/:path',
        permanent: true,
      },
      // The facts page moved to /ai-info.
      { source: '/entity-map', destination: '/ai-info', permanent: true },
      // Thin guides folded into the full one on the same subject.
      { source: '/:region/blog/:slug(best-wireless-earbuds-under-30|best-wireless-earbuds-under-20-compared)', destination: '/:region/blog/best-wireless-earbuds-2026', permanent: true },
      { source: '/:region/blog/pet-care-essentials-budget', destination: '/:region/blog/pet-accessories-roundup', permanent: true },
      // Agents type the bare address; the root itself defaults to /eu.
      { source: '/:page(about|contact|privacy|terms)', destination: '/eu/:page', permanent: true },
      { source: '/il/coupons.md', destination: '/il/aliexpress-deals.md', permanent: false },
      { source: '/il/coupons', destination: '/il/aliexpress-deals', permanent: false },
      // Ended listings that AI answers still link to: a live search for the same kind of product.
      ...endedProductRedirects(),
    ];
  },
  async rewrites() {
    // The first-party PostHog proxy.
    const ingest = [
      { source: '/ingest/static/:path*', destination: 'https://eu-assets.i.posthog.com/static/:path*' },
      { source: '/ingest/array/:path*', destination: 'https://eu-assets.i.posthog.com/array/:path*' },
      { source: '/ingest/:path*', destination: 'https://eu.i.posthog.com/:path*' },
    ];
    // beforeFiles: the product page's dynamic [id] route would otherwise claim "<id>.md".
    // Markdown and language variants get their own URL so the HTML needs no Vary,
    // which would split the CDN cache per browser and send most visitors to a cold render.
    const beforeFiles = [
      // MCP server at /mcp (Streamable HTTP), its server card (SEP-2127) and the AI Catalog.
      // beforeFiles: the [region] route would otherwise claim /mcp.
      { source: '/mcp', destination: '/api/mcp' },
      { source: '/mcp/server-card', destination: '/api/mcp/server-card' },
      { source: '/.well-known/mcp/server-card.json', destination: '/api/mcp/server-card' },
      { source: '/.well-known/mcp.json', destination: '/api/mcp/server-card' },
      { source: '/.well-known/ai-catalog.json', destination: '/api/ai-catalog' },
      // RFC 9727: the well-known path for an API catalog.
      { source: '/.well-known/api-catalog', destination: '/api/api-catalog' },
      {
        source: `/:region(${REGIONS})`,
        has: [{ type: 'header', key: 'accept', value: HOME_MARKDOWN_ACCEPT }],
        destination: '/api/home-markdown?region=:region',
      },
      { source: `/:region(${REGIONS}).md`, destination: '/api/home-markdown?region=:region' },
      {
        source: '/deals',
        has: [{ type: 'header', key: 'accept-language', value: '(?:he|he-[^,;]*)(?:[,;].*)?' }],
        missing: [{ type: 'query', key: 'region' }],
        destination: '/deals?region=il',
      },
      // Markdown mirror of the Israel weekly deals page.
      { source: '/il/aliexpress-deals.md', destination: '/api/il-deals-markdown' },
      { source: '/:region/product/:id(\\d+).md', destination: '/api/products/markdown?region=:region&id=:id' },
      {
        source: '/:region/product/:id(\\d+)',
        has: [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }],
        destination: '/api/products/markdown?region=:region&id=:id',
      },
    ];
    // Local-only proxy to the standalone API server. In production every /api
    // route is served by pages/api, and this rule would point unmatched ones at
    // a localhost that does not exist inside the Vercel function.
    if (process.env.NODE_ENV === 'production') return { beforeFiles, afterFiles: ingest };
    return {
      beforeFiles,
      afterFiles: [...ingest, { source: '/api/:path*', destination: 'http://localhost:4123/api/v1/:path*' }],
    };
  },
  async headers() {
    // A later rule that sets the same header replaces an earlier one: the sitewide
    // rule comes first, and the page rules repeat its links next to their markdown mirror.
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: CSP },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Link', value: AGENT_LINKS },
        ],
      },
      {
        source: `/:region(${REGIONS})`,
        headers: [{ key: 'Link', value: `</:region.md>; rel="alternate"; type="text/markdown", ${AGENT_LINKS}` }],
      },
      {
        source: '/:region/product/:id(\\d+)',
        headers: [{ key: 'Link', value: `</:region/product/:id.md>; rel="alternate"; type="text/markdown", ${AGENT_LINKS}` }],
      },
      {
        source: '/admin/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: ADMIN_CSP },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      // A font file's name carries its content, so a changed font has a new address.
      { source: '/fonts/:file(.*\\.woff2)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/mall/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
      // The 3D mall itself: search engines are told to skip it and its files, and find /:region/mall instead.
      { source: '/jungle-:key', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      {
        source: '/jungle-:key/:file*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      { source: PRICE_CHECK, headers: [{ key: 'Vary', value: 'Origin' }] },
      {
        source: PRICE_CHECK,
        has: [{ type: 'header', key: 'origin', value: PRICE_CHECK_ORIGIN }],
        headers: [{ key: 'Access-Control-Allow-Origin', value: ':origin' }],
      },
    ];
  },
};

// Israel price estimates convert at the Bank of Israel rate of the day the
// site was built; lib/landed-cost.ts holds the dated fallback.
module.exports = async () => {
  const boi = await fetchBoiUsdIls();
  // SITE_BUILD lets a page that a browser saved earlier notice that the site has moved on.
  const env = { SITE_BUILD: process.env.VERCEL_GIT_COMMIT_SHA ?? '' };
  return { ...config, env: boi ? { ...env, NEXT_PUBLIC_BOI_USD_ILS: String(boi.rate) } : env };
};
module.exports.base = config;
