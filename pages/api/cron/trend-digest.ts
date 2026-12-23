import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import { CONTACT_EMAIL } from '../../../lib/mail';
import { db } from '../../../lib/trend-store';
import { digestText, readTrendMonitor } from '../../../lib/trend-monitor';
import { cronRoute } from '../../../lib/cron-lease';

/** Daily email to the owner: what the trend pipeline found and published, and any source that went quiet. `?dry=1` returns the text without sending. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.authorization === `Bearer ${secret}`;
  if (!cron && !authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  const sql = db();
  if (!sql) return res.status(503).json({ error: 'DATABASE_URL not configured' });
  const m = await readTrendMonitor(sql);
  const text = digestText(m);
  const subject = `Shopli trends: ${m.live.filter((p) => p.liveOn === m.at.slice(0, 10)).length} live today${m.alerts.length ? `, ${m.alerts.length} to check` : ''}`;
  res.setHeader('Cache-Control', 'no-store');
  if (req.query.dry === '1') return res.status(200).json({ subject, text, monitor: m });
  const { RESEND_API_KEY: key, RESEND_FROM_EMAIL: from } = process.env;
  if (!key || !from) return res.status(503).json({ error: 'Resend not configured' });
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [CONTACT_EMAIL], subject, text }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await r.text().catch(() => '');
  if (!r.ok) {
    console.error('[trend-digest] resend', r.status, body.slice(0, 200));
    return res.status(502).json({ error: `resend ${r.status}` });
  }
  res.status(200).json({ sent: true, subject, alerts: m.alerts });
}

export default cronRoute('trend-digest', handler);
