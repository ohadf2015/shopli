import { NextApiRequest, NextApiResponse } from 'next';
import { waitUntil } from '@vercel/functions';
import { getProductsByIds } from '../../lib/aliexpress';
import { ItemTitles, mayReanchor, NewsletterStore, openNewsletterStore, sanitizeWishlistIds, seedPrices, SeedPrices, senderId, signup, SignupInput } from '../../lib/newsletter';
import { chunkIds, FetchedPrice } from '../../lib/price-watch';
import { isValidEmail, MailInput, MailResult, ownsAddress, sendMail } from '../../lib/mail';
import { consentScope } from '../../lib/mail-copy';
import { isValidRegion } from '../../lib/regions';
import { parsePrice, targetFits } from '../../lib/price-drop-rule';
import { clientAddress, overLimit, rateLimiter } from '../../lib/rate-limit';
import { getProductCopy, savedTitles } from '../../lib/product-copy';
import { tagged } from '../../lib/call-source';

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

/** Our saved copy of one item, for when AliExpress is slow to answer. */
async function storedPrice(id: string, region: string): Promise<FetchedPrice | null> {
  const p = await getProductCopy(id, region);
  return p && p.price > 0 ? { id, title: p.title, price: p.price, currency: p.currency, imageUrl: p.imageUrl } : null;
}

function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}

export function createSignupHandler(deps: {
  openStore: () => Promise<NewsletterStore | null>;
  send: (m: MailInput) => Promise<MailResult>;
  /** Today's prices for signed-up items, from the same source as the product page. */
  lookup?: (ids: string[], region: string) => Promise<FetchedPrice[]>;
  seed?: SeedPrices;
  stored?: (id: string, region: string) => Promise<FetchedPrice | null>;
  titles?: ItemTitles;
}) {
  const allow = rateLimiter(30, 0.2);
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, message: 'Method not allowed' });
    }
    if (overLimit(allow, req, res, { ok: false })) return;

    const { email, region, wishlist, items, source, consent_text, distinct_id, website, target_price } = req.body || {};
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

    const pageAlert = src === 'shopli_price_alert';
    const target = pageAlert && target_price != null ? parsePrice(target_price) : null;
    if (pageAlert && target_price != null && !target) return res.status(400).json({ ok: false, message: 'Invalid price' });

    const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
    try {
      const store = await deps.openStore();
      if (!store) return res.status(503).json({ ok: false, message: 'Service unavailable' });
      const where = typeof region === 'string' && isValidRegion(region) ? region : 'eu';
      const wishlistIds = alertForm ? sanitizeWishlistIds(items) : [];
      const input: SignupInput = {
        email: address,
        region: where,
        source: src,
        consentText: scope ? consent_text : null,
        marketing: scope === 'deals' && !alertForm,
        wishlistIds,
        country: /^[A-Z]{2}$/.test(country) ? country : null,
        distinctId: typeof distinct_id === 'string' && distinct_id.length <= 200 ? distinct_id : null,
        owner: ownsAddress(req.headers.cookie, address, process.env.CRON_SECRET),
      };
      // The product page's alert waits briefly for its item, so the confirm email can show it and its alert price.
      const known = pageAlert && deps.lookup && wishlistIds.length
        ? await within(deps.lookup(wishlistIds.slice(0, 1), where), LOOKUP_MS, [] as FetchedPrice[])
        : [];
      let first = known.find((p) => p.id === wishlistIds[0] && p.price > 0);
      if (target) {
        first ??= (wishlistIds[0] && (await deps.stored?.(wishlistIds[0], where))) || undefined;
        if (!first) return res.status(503).json({ ok: false, message: 'Price unavailable' });
        if (!targetFits(target, first.price)) return res.status(409).json({ ok: false, message: 'Already at that price', price: first.price });
        input.wanted = { price: first.price, target };
      }
      const from = clientAddress(req);
      const secret = process.env.CRON_SECRET || '';
      const room = input.owner || (await store.takeRoom(senderId(from, secret)).catch((err) => {
        console.error('[NEWSLETTER] the mail limits could not be read:', err);
        return false;
      }));
      let unsent = !room;
      const done = await signup(store, input, {
        from,
        send: deps.send,
        room,
        onUnsent: () => { unsent = true; },
        secret,
        item: first ? { title: first.title, price: first.price, imageUrl: first.imageUrl, target } : null,
        titles: deps.titles,
        // Saved before the email goes out: a confirmed address must never be promised a price nobody is watching.
        prepare: async () => !target || !!(await deps.seed?.(address, where, [first!], true, target)),
      });
      if (!done) return res.status(503).json({ ok: false, message: 'Service unavailable' });
      const { confirmation, before, change } = done;
      // A refused confirmation (the hourly cap) records nothing either, so the form cannot be used to load the price API.
      const added = wishlistIds.filter((id) => !change?.items?.includes(id));
      if (!target && deps.seed && added.length && confirmation !== 'not_sent') {
        const seed = deps.seed;
        const rest = added.slice(0, SEED_MAX).filter((id) => !known.some((p) => p.id === id));
        const more = rest.length && deps.lookup ? deps.lookup(rest, where).catch(() => [] as FetchedPrice[]) : Promise.resolve([] as FetchedPrice[]);
        waitUntil(more.then(async (prices) => {
          const found = [...known, ...prices].filter((p) => added.includes(p.id));
          for (const overwrite of [true, false]) {
            const these = found.filter((p) => (pageAlert && mayReanchor(before, input, p.id)) === overwrite);
            if (these.length) await seed(address, where, these, overwrite, null);
          }
        }));
      }
      // Whether an address is on the list is for its owner to know; everyone else hears only whether the mail we tried could go out.
      return res.status(200).json({ ok: true, message: 'Subscribed!', confirmation: input.owner ? confirmation : unsent ? 'not_sent' : 'sent' });
    } catch (err) {
      console.error('[NEWSLETTER] sign-up failed:', err);
      return res.status(503).json({ ok: false, message: 'Service unavailable' });
    }
  };
}

export default tagged('email', createSignupHandler({ openStore: openNewsletterStore, send: (m) => sendMail(m), lookup: lookupPrices, seed: seedPrices, stored: storedPrice, titles: savedTitles }));
