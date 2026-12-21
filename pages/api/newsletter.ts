import { NextApiRequest, NextApiResponse } from 'next';
import { neon } from '@neondatabase/serverless';
import { waitUntil } from '@vercel/functions';
import { getProductsByIds } from '../../lib/aliexpress';
import { NewsletterStore, openNewsletterStore, sanitizeWishlistIds, signup } from '../../lib/newsletter';
import { chunkIds, createNeonWatchStore, ensureWatchTable, FetchedPrice, seedBaselines } from '../../lib/price-watch';
import { isValidEmail, MailInput, MailResult, sendMail } from '../../lib/mail';
import { consentScope } from '../../lib/mail-copy';
import { isValidRegion } from '../../lib/regions';

const SOURCES = ['shopli_web', 'shopli_wishlist', 'shopli_price_alert', 'home', 'collection', 'mood', 'weekly'];

/** Items whose price is recorded at sign-up; the rest get theirs at the next daily check. */
const SEED_MAX = 8;

/** How long a price-alert sign-up waits for the item, so the confirm email can show it. */
const LOOKUP_MS = 2500;

async function lookupPrices(ids: string[], region: string): Promise<FetchedPrice[]> {
  const prices: FetchedPrice[] = [];
  for (const chunk of chunkIds(ids.slice(0, SEED_MAX))) {
    const products = await getProductsByIds(chunk, region).catch(() => []);
    prices.push(...products.map((p) => ({ id: p.id, title: p.title, price: p.price, currency: p.currency, imageUrl: p.imageUrl })));
  }
  return prices;
}

/** Records today's price for the items just signed up, so the daily check uses the threshold the page showed. */
async function seedPrices(email: string, region: string, prices: FetchedPrice[], overwrite: boolean): Promise<void> {
  const dbUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
  if (!dbUrl || !prices.length) return;
  try {
    const sql = neon(dbUrl);
    await ensureWatchTable(sql);
    await seedBaselines(createNeonWatchStore(sql), email, region, prices, { overwrite });
  } catch (err) {
    console.warn('[NEWSLETTER] baseline not recorded at sign-up:', err);
  }
}

function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}

export function createSignupHandler(deps: {
  openStore: () => Promise<NewsletterStore | null>;
  send: (m: MailInput) => Promise<MailResult>;
  /** Today's prices for signed-up items, from the same source as the product page. */
  lookup?: (ids: string[], region: string) => Promise<FetchedPrice[]>;
  seed?: (email: string, region: string, prices: FetchedPrice[], overwrite: boolean) => Promise<void>;
}) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, message: 'Method not allowed' });
    }

    const { email, region, wishlist, items, source, consent_text, distinct_id, website } = req.body || {};
    // Honeypot: only bots fill it, and they get the same answer as a person.
    if (website) return res.status(200).json({ ok: true, message: 'Subscribed!', confirmation: 'sent' });

    const scope = consentScope(consent_text);
    const src = SOURCES.includes(source) ? source : wishlist === true ? 'shopli_wishlist' : 'shopli_web';
    const alertForm = src === 'shopli_wishlist' || src === 'shopli_price_alert';
    // Deal alerts need their own sentence; an alert form may omit one only for a remembered address.
    if (alertForm ? consent_text != null && scope !== 'alerts' : scope !== 'deals') {
      return res.status(400).json({ ok: false, message: 'Missing consent' });
    }
    const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!isValidEmail(address)) return res.status(400).json({ ok: false, message: 'Invalid email address' });

    const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
    try {
      const store = await deps.openStore();
      if (!store) return res.status(503).json({ ok: false, message: 'Service unavailable' });
      const where = typeof region === 'string' && isValidRegion(region) ? region : 'eu';
      const wishlistIds = alertForm ? sanitizeWishlistIds(items) : [];
      const pageAlert = src === 'shopli_price_alert';
      // The product page's alert waits briefly for its item, so the confirm email can show it and its alert price.
      const known = pageAlert && deps.lookup && wishlistIds.length
        ? await within(deps.lookup(wishlistIds.slice(0, 1), where), LOOKUP_MS, [] as FetchedPrice[])
        : [];
      const first = known.find((p) => p.id === wishlistIds[0] && p.price > 0);
      const confirmation = await signup(
        store,
        {
          email: address,
          region: where,
          source: src,
          consentText: scope ? consent_text : null,
          marketing: scope === 'deals' && !alertForm,
          wishlistIds,
          country: /^[A-Z]{2}$/.test(country) ? country : null,
          distinctId: typeof distinct_id === 'string' && distinct_id.length <= 200 ? distinct_id : null,
        },
        {
          send: deps.send,
          secret: process.env.CRON_SECRET || '',
          item: first ? { title: first.title, price: first.price, imageUrl: first.imageUrl } : null,
        },
      );
      // A refused confirmation (the hourly cap) records nothing either, so the form cannot be used to load the price API.
      if (deps.seed && wishlistIds.length && confirmation !== 'not_sent') {
        const seed = deps.seed;
        const rest = wishlistIds.slice(0, SEED_MAX).filter((id) => !known.some((p) => p.id === id));
        const more = rest.length && deps.lookup ? deps.lookup(rest, where).catch(() => [] as FetchedPrice[]) : Promise.resolve([] as FetchedPrice[]);
        waitUntil(more.then((prices) => seed(address, where, [...known, ...prices], pageAlert)));
      }
      return res.status(200).json({ ok: true, message: 'Subscribed!', confirmation });
    } catch (err) {
      console.error('[NEWSLETTER] sign-up failed:', err);
      return res.status(503).json({ ok: false, message: 'Service unavailable' });
    }
  };
}

export default createSignupHandler({ openStore: openNewsletterStore, send: (m) => sendMail(m), lookup: lookupPrices, seed: seedPrices });
