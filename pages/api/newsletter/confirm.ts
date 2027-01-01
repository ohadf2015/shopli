import type { NextApiRequest, NextApiResponse } from 'next';
import { applyChange, NewsletterStore, openNewsletterStore, seedPrices, SeedPrices } from '../../../lib/newsletter';
import { mailPage, ownerCookie, verifyChange, verifyToken } from '../../../lib/mail';
import { escapeHtml } from '../../../lib/price-watch';
import { mailCopy } from '../../../lib/mail-copy';

export const config = { api: { bodyParser: false } };

/** GET only shows a button, because mail scanners follow links; POST confirms. */
export function createConfirmHandler(deps: { openStore: () => Promise<NewsletterStore | null>; seed?: SeedPrices }) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end();
    const secret = process.env.CRON_SECRET;
    const store = secret ? await deps.openStore() : null;
    if (!store) return res.status(503).send('Not configured');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const invalid = mailCopy('eu');
    const invalidPage = () => res.status(400).send(mailPage('eu', invalid.invalidTitle, invalid.invalidBody));
    const change = verifyChange(req.query.t, secret);
    const id = change?.id ?? verifyToken(req.query.t, 'confirm', secret);
    if (!id) return invalidPage();

    if (req.method === 'POST') {
      const row = change
        ? await applyChange(store, id, change.change, deps.seed ?? seedPrices)
        : (await store.confirm(id)) && (await store.findById(id));
      if (!row) return invalidPage();
      const { region } = row;
      const c = mailCopy(region);
      res.setHeader('Set-Cookie', ownerCookie(row.email, secret!));
      return res.status(200).send(mailPage(region, c.confirmedTitle, c.confirmedBody));
    }

    const row = await store.findById(id);
    if (!row) return invalidPage();
    const c = mailCopy(row.region);
    const form =
      `<form method="post" action="/api/newsletter/confirm?t=${encodeURIComponent(String(req.query.t))}">` +
      `<button type="submit" style="font-size:16px;padding:10px 18px;border-radius:6px;border:0;background:#111;color:#fff;cursor:pointer">${escapeHtml(c.confirmButton)}</button>` +
      '</form>';
    return res.status(200).send(mailPage(row.region, c.confirmSubject, c.confirmIntro, form));
  };
}

export default createConfirmHandler({ openStore: openNewsletterStore });
