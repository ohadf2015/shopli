import type { NextApiRequest, NextApiResponse } from 'next';
import sharp from 'sharp';
import { fetchPhoto } from '../../../lib/og-image';

/** A product photo as JPEG, for the drawn cards: they can't read the WebP and AVIF that AliExpress serves for some. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const bytes = await fetchPhoto(typeof req.query.url === 'string' ? req.query.url : null);
  try {
    if (!bytes) throw new Error('no photo');
    const jpeg = await sharp(bytes)
      .resize(1080, 1080, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 88 })
      .toBuffer();
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, s-maxage=86400');
    return res.status(200).send(jpeg);
  } catch {
    return res.status(404).send('Not found');
  }
}
