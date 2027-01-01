import { GetServerSideProps } from 'next';
import { SITE_URL } from '../lib/seo';
import { parseSitemapXml, sitemapMarkdown, sitemapSourceOrigins } from '../lib/sitemap-md';

/** /sitemap.md: the full sitemap as a Markdown list for agents (linked from llms.txt). */
export const getServerSideProps: GetServerSideProps = async ({ req, res }) => {
  let entries: ReturnType<typeof parseSitemapXml> = [];
  for (const origin of sitemapSourceOrigins(req.headers.host)) {
    try {
      const r = await fetch(`${origin}/sitemap.xml?all=1`, { signal: AbortSignal.timeout(9000) });
      if (!r.ok) continue;
      entries = parseSitemapXml(await r.text());
      if (entries.length) break;
    } catch {
      // Try the next origin; the page still answers with a pointer to the XML.
    }
  }
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    entries.length ? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=60, must-revalidate'
  );
  res.statusCode = 200;
  res.write(
    entries.length
      ? sitemapMarkdown(entries)
      : `# Shopli sitemap\n\nThe page list is not available right now. Use [sitemap.xml](${SITE_URL}/sitemap.xml?all=1) or [llms.txt](${SITE_URL}/llms.txt).\n`
  );
  res.end();
  return { props: {} };
};

export default function SitemapMarkdown() {
  return null;
}
