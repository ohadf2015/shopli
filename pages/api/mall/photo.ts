import type { NextApiRequest, NextApiResponse } from 'next';
import { tagged } from '../../../lib/call-source';
import { cdnImage, isCdnImage } from '../../../lib/img';
import { mallPool } from '../../../lib/mall-load';
import { goProductId } from '../../../lib/out-link';
import { isValidRegion } from '../../../lib/regions';

const WIDTH = 480;
const MAX_BYTES = 3 * 1024 * 1024;

/**
 * A mall product's photo from our own address. The 3D scene paints photos onto shelves,
 * and a browser refuses to do that with a picture from another site. Only products that can
 * be in the mall today are served, by id, so this is no general image proxy.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const region = String(req.query.region ?? '');
  const id = goProductId(req.query.id);
  if (!id || !isValidRegion(region)) return res.status(400).end();
  const url = (await mallPool(region)).find((p) => p.productId === id)?.imageUrl;
  if (!url || !isCdnImage(url)) return res.status(404).end();
  const pic = await fetch(cdnImage(url, WIDTH), { headers: { Accept: 'image/webp,image/jpeg' }, signal: AbortSignal.timeout(6000) }).catch(() => null);
  const type = pic?.headers.get('content-type') ?? '';
  if (!pic?.ok || !/^image\/(webp|jpeg|png)$/.test(type)) return res.status(502).end();
  const body = Buffer.from(await pic.arrayBuffer());
  if (!body.length || body.length > MAX_BYTES) return res.status(502).end();
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800');
  return res.status(200).send(body);
}

export default tagged('mall', handler);
