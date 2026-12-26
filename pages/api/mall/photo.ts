import type { NextApiRequest, NextApiResponse } from 'next';
import { tagged } from '../../../lib/call-source';
import { cdnImage, isCdnImage } from '../../../lib/img';
import { mallPhotos } from '../../../lib/mall-load';
import { bestPhoto } from '../../../lib/mall-photo';
import { goProductId } from '../../../lib/out-link';
import { isValidRegion } from '../../../lib/regions';

const WIDTH = 480;
const MAX_BYTES = 3 * 1024 * 1024;
const DAY = 86400;

/**
 * The photo that shows a mall product best, from our own address. The 3D scene cuts the product
 * out of it, and a browser refuses to do that with a picture from another site. Only products
 * that can be in the mall today are served, by id, so this is no general image proxy.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const region = String(req.query.region ?? '');
  const id = goProductId(req.query.id);
  if (!id || !isValidRegion(region)) return res.status(400).end();
  const photos = (await mallPhotos(id, region))?.filter(isCdnImage);
  if (!photos?.length) return res.status(404).end();
  const url = await bestPhoto(photos);
  const pic = await fetch(cdnImage(url, WIDTH), { headers: { Accept: 'image/webp,image/jpeg' }, signal: AbortSignal.timeout(6000) }).catch(() => null);
  const type = pic?.headers.get('content-type') ?? '';
  if (!pic?.ok || !/^image\/(webp|jpeg|png)$/.test(type)) return res.status(502).end();
  const body = Buffer.from(await pic.arrayBuffer());
  if (!body.length || body.length > MAX_BYTES) return res.status(502).end();
  res.setHeader('Content-Type', type);
  // With one photo to choose from the rest were not saved yet: look again soon.
  const days = photos.length > 1 ? 7 : 0.25;
  res.setHeader('Cache-Control', `public, max-age=${Math.min(1, days) * DAY}, s-maxage=${days * DAY}, stale-while-revalidate=${7 * DAY}`);
  return res.status(200).send(body);
}

export default tagged('mall', handler);
