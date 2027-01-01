import type { NextApiRequest, NextApiResponse } from 'next';
import { applyChange, describeChange, ItemTitles, NewsletterStore, openNewsletterStore, seedPrices, SeedPrices } from '../../../lib/newsletter';
import { changeHtml, confirmAsk, mailPage, ownerCookie, verifyChange, verifyToken } from '../../../lib/mail';
import { escapeHtml } from '../../../lib/price-watch';
import { mailCopy } from '../../../lib/mail-copy';
import { savedTitles } from '../../../lib/product-copy';

export const config = { api: { bodyParser: false } };

/** GET only shows a button, because mail scanners follow links; POST confirms. */
export function createConfirmHandler(deps: { openStore: () => Promise<NewsletterStore | null>; seed?: SeedPrices; titles?: ItemTitles }) {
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
      const seen = await store.findById(id);
      // The page says so in its form when it showed the deal-alerts sentence.
      const deals = seen && req.query.deals === '1' ? mailCopy(seen.region).consentDeals : null;
      const row = change ? await applyChange(store, id, change.change, deps.seed ?? seedPrices) : await store.confirm(id, deals);
      if (!row) return invalidPage();
      const { region } = row;
      const c = mailCopy(region);
      res.setHeader('Set-Cookie', ownerCookie(row.email, secret!));
      return res.status(200).send(mailPage(region, change ? c.change.done : c.confirmedTitle, c.confirmedBody));
    }

    const row = await store.findById(id);
    if (!row) return invalidPage();
    const c = mailCopy(row.region);
    const form =
      `<form method="post" action="/api/newsletter/confirm?t=${encodeURIComponent(String(req.query.t))}${!change && row.consent_at ? '&amp;deals=1' : ''}">` +
      `<button type="submit" style="font-size:16px;padding:10px 18px;border-radius:6px;border:0;background:#111;color:#fff;cursor:pointer">${escapeHtml(change ? c.change.button : c.confirmButton)}</button>` +
      '</form>';
    if (change) return res.status(200).send(mailPage(row.region, c.change.title, c.change.intro, changeHtml(await describeChange(row, change.change, deps.titles)) + form));
    return res.status(200).send(mailPage(row.region, c.confirmSubject, confirmAsk(row), form));
  };
}

export default createConfirmHandler({ openStore: openNewsletterStore, titles: savedTitles });
