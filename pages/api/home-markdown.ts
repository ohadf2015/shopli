import type { NextApiRequest, NextApiResponse } from 'next';
import { COPY } from '../[region]/index';
import { loadHomeProps } from '../../lib/home-props';
import { homeMarkdown } from '../../lib/home-markdown';
import { cacheIfNotEmpty } from '../../lib/cache';
import { isValidRegion } from '../../lib/regions';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const region = String(req.query.region || '');
  if (!isValidRegion(region)) return res.status(404).send('# Not found\n');
  const props = await loadHomeProps(region);
  cacheIfNotEmpty(res, props.drops.length + props.sellers.length > 0 && props.pricesChecked, 'public, s-maxage=600, stale-while-revalidate=86400');
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.status(200).send(homeMarkdown(props, props.rtl ? COPY.he : COPY.en));
}
