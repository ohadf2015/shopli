import type { NextApiRequest, NextApiResponse } from 'next';
import { homeCopy } from '../[region]/index';
import { loadHomeProps } from '../../lib/home-props';
import { homeMarkdown } from '../../lib/home-markdown';
import { cacheIfNotEmpty, PRICE_PAGE_CACHE } from '../../lib/cache';
import { isValidRegion } from '../../lib/regions';
import { tagged } from '../../lib/call-source';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const region = String(req.query.region || '');
  if (!isValidRegion(region)) return res.status(404).send('# Not found\n');
  const props = await loadHomeProps(region);
  cacheIfNotEmpty(res, props.drops.length + props.sellers.length > 0 && props.pricesChecked, PRICE_PAGE_CACHE);
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.status(200).send(homeMarkdown(props, homeCopy(props.config?.lang)));
}

export default tagged('home', handler);
