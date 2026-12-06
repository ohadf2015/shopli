import { NextApiRequest, NextApiResponse } from 'next';
import { handleNewsletterSignup, sanitizeWishlistIds } from '../../lib/newsletter';
import { consentScope } from '../../lib/mail-copy';
import { isValidRegion } from '../../lib/regions';

const SOURCES = ['shopli_web', 'shopli_wishlist', 'shopli_price_alert', 'home', 'collection', 'mood', 'weekly'];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method not allowed' });
  }

  const { email, region, wishlist, items, source, consent_text, distinct_id, website } = req.body || {};
  // Honeypot: only bots fill it, and they get the same answer as a person.
  if (website) return res.status(200).json({ ok: true, message: 'Subscribed!' });

  const scope = consentScope(consent_text);
  const src = SOURCES.includes(source) ? source : wishlist === true ? 'shopli_wishlist' : 'shopli_web';
  const alertForm = src === 'shopli_wishlist' || src === 'shopli_price_alert';
  // Deal alerts need their own sentence; an alert form may omit one only for a remembered address.
  if (alertForm ? consent_text != null && scope !== 'alerts' : scope !== 'deals') {
    return res.status(400).json({ ok: false, message: 'Missing consent' });
  }

  const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
  const result = await handleNewsletterSignup({
    email: typeof email === 'string' ? email.trim().toLowerCase() : '',
    region: typeof region === 'string' && isValidRegion(region) ? region : 'eu',
    source: src,
    consentText: scope ? consent_text : null,
    marketing: scope === 'deals' && !alertForm,
    wishlistIds: alertForm ? sanitizeWishlistIds(items) : [],
    country: /^[A-Z]{2}$/.test(country) ? country : null,
    distinctId: typeof distinct_id === 'string' && distinct_id.length <= 200 ? distinct_id : null,
  });
  res.status(result.ok ? 200 : 400).json(result);
}
