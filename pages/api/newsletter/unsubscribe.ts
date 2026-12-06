import type { NextApiRequest, NextApiResponse } from 'next';
import { findSubscriber, newsletterSql, unsubscribeAddress } from '../../../lib/newsletter';
import { mailPage, verifyToken } from '../../../lib/mail';
import { escapeHtml } from '../../../lib/price-watch';
import { mailCopy } from '../../../lib/mail-copy';

// One-click clients (RFC 8058) may post multipart bodies; only the token in the URL matters.
export const config = { api: { bodyParser: false } };

/** GET asks first, because mail scanners follow links; POST unsubscribes. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end();
  const sql = newsletterSql();
  if (!process.env.CRON_SECRET || !sql) return res.status(503).send('Not configured');

  const id = verifyToken(req.query.t, 'unsubscribe', process.env.CRON_SECRET);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const invalid = mailCopy('eu');
  if (!id) return res.status(400).send(mailPage('eu', invalid.invalidTitle, invalid.invalidBody));

  if (req.method === 'POST') {
    const region = (await unsubscribeAddress(sql, id)) || 'eu';
    const c = mailCopy(region);
    return res.status(200).send(mailPage(region, c.unsubDoneTitle, c.unsubDoneBody));
  }

  const row = await findSubscriber(sql, id);
  if (!row) return res.status(400).send(mailPage('eu', invalid.invalidTitle, invalid.invalidBody));
  const c = mailCopy(row.region);
  const form =
    `<form method="post" action="/api/newsletter/unsubscribe?t=${encodeURIComponent(String(req.query.t))}">` +
    `<button type="submit" style="font-size:16px;padding:10px 18px;border-radius:6px;border:0;background:#111;color:#fff;cursor:pointer">${escapeHtml(c.unsubButton)}</button>` +
    '</form>';
  return res.status(200).send(mailPage(row.region, c.unsubAsk(row.email), c.unsubBody, form));
}
