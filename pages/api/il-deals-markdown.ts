import type { NextApiRequest, NextApiResponse } from 'next';
import { ilDealsMarkdown, IL_DEALS_PATH } from '../../lib/il-weekly-deals';
import { loadIlDealsPage } from '../../lib/weekly-store';
import { SITE_URL } from '../../lib/seo';

/** Markdown mirror of /il/aliexpress-deals for answer engines. */
export default async function handler(_req: NextApiRequest, res: NextApiResponse) {
  const page = await loadIlDealsPage();
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Link', `<${SITE_URL}${IL_DEALS_PATH}>; rel="canonical"`);
  res.setHeader('Cache-Control', page ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'public, s-maxage=600');
  res.status(200).send(ilDealsMarkdown(page));
}
