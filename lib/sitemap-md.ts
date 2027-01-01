import { SITE_URL } from './seo';

/**
 * sitemap.md: the XML sitemap as a Markdown list, grouped by region and kind of
 * page, for agents that read Markdown and would otherwise parse XML. Built from
 * sitemap.xml?all=1 itself, so the two can never list different pages.
 */

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

const decode = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

export function parseSitemapXml(xml: string): SitemapEntry[] {
  const out: SitemapEntry[] = [];
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = /<loc>([^<]+)<\/loc>/.exec(m[1])?.[1];
    if (!loc) continue;
    const lastmod = /<lastmod>([^<]+)<\/lastmod>/.exec(m[1])?.[1];
    out.push({ loc: decode(loc.trim()), ...(lastmod ? { lastmod: lastmod.trim() } : {}) });
  }
  return out;
}

const REGION_RE = /^[a-z]{2}$/;
/** Product pages are the bulk of the sitemap; list this many per region and point at the XML for the rest. */
export const PRODUCTS_PER_REGION = 25;

const KINDS: Array<[string, string]> = [
  ['collection', 'Collections'],
  ['blog', 'Guides'],
  ['compare', 'Comparisons'],
  ['mood', 'Mood boards'],
  ['weekly', 'Weekly issues'],
  ['product', 'Products'],
];

function labelOf(url: string): string {
  const path = new URL(url).pathname.replace(/\/$/, '');
  const last = decodeURIComponent(path.split('/').filter(Boolean).pop() || 'Home');
  return last.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

export function sitemapMarkdown(entries: SitemapEntry[], siteUrl: string = SITE_URL): string {
  const line = (e: SitemapEntry) => `- [${labelOf(e.loc)}](${e.loc})${e.lastmod ? `, updated ${e.lastmod}` : ''}`;
  const general: SitemapEntry[] = [];
  const byRegion = new Map<string, Map<string, SitemapEntry[]>>();

  for (const e of entries) {
    let parts: string[];
    try {
      parts = new URL(e.loc).pathname.split('/').filter(Boolean);
    } catch {
      continue;
    }
    if (!parts.length || !REGION_RE.test(parts[0])) {
      general.push(e);
      continue;
    }
    const [region, kindSeg] = parts;
    const kind = parts.length === 1 ? 'home' : KINDS.find(([seg]) => seg === kindSeg)?.[0] || 'other';
    const kinds = byRegion.get(region) || new Map<string, SitemapEntry[]>();
    kinds.set(kind, [...(kinds.get(kind) || []), e]);
    byRegion.set(region, kinds);
  }

  const out: string[] = [
    '# Shopli sitemap',
    '',
    `Every indexable page on ${siteUrl}, grouped by region. The same pages are in [sitemap.xml](${siteUrl}/sitemap.xml?all=1); [llms.txt](${siteUrl}/llms.txt) explains the site and its agent endpoints.`,
    '',
    `Product pages here are a sample. Each product page also exists as Markdown (add \`.md\`), and the MCP server and APIs return an affiliate \`buyUrl\` for every product.`,
    '',
  ];
  if (general.length) out.push('## All regions', '', ...general.map(line), '');

  for (const [region, kinds] of [...byRegion.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    out.push(`## Region: ${region}`, '');
    const home = kinds.get('home') || [];
    out.push(...home.map(line));
    for (const [seg, title] of [...KINDS, ['other', 'Other pages'] as [string, string]]) {
      const list = kinds.get(seg);
      if (!list?.length) continue;
      const shown = seg === 'product' ? list.slice(0, PRODUCTS_PER_REGION) : list;
      out.push('', `### ${title}`, '', ...shown.map(line));
      if (shown.length < list.length) out.push(`- ${list.length - shown.length} more product pages: see [sitemap.xml](${siteUrl}/sitemap.xml?all=1)`);
    }
    out.push('');
  }
  return out.join('\n');
}

/** Hosts a request may name that the markdown sitemap will read its XML from: the site itself and this project's Vercel deployments. */
export function sitemapSourceOrigins(host: string | undefined, siteUrl: string = SITE_URL): string[] {
  const origins: string[] = [];
  if (host && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.vercel\.app$/i.test(host)) origins.push(`https://${host}`);
  origins.push(siteUrl);
  return origins;
}
