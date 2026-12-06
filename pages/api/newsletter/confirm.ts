import type { NextApiRequest, NextApiResponse } from 'next';
import { confirmSubscriber, newsletterSql } from '../../../lib/newsletter';
import { mailPage, verifyToken } from '../../../lib/mail';
import { mailCopy } from '../../../lib/mail-copy';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'GET') return res.status(405).end();
  const sql = newsletterSql();
  if (!process.env.CRON_SECRET || !sql) return res.status(503).send('Not configured');

  const id = verifyToken(req.query.t, 'confirm', process.env.CRON_SECRET);
  const region = id ? await confirmSubscriber(sql, id) : null;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!region) {
    const c = mailCopy('eu');
    return res.status(400).send(mailPage('eu', c.invalidTitle, c.invalidBody));
  }
  const c = mailCopy(region);
  return res.status(200).send(mailPage(region, c.confirmedTitle, c.confirmedBody));
}
