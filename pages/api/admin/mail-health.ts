import type { NextApiRequest, NextApiResponse } from 'next';
import { authorized } from '../../../lib/admin-auth';
import type { MailEnv, MailFetch } from '../../../lib/mail';

/** Whether mail can go out, without ever returning the key, the full from-address or the postal address. */
export async function mailHealth(env: MailEnv, doFetch: MailFetch) {
  const fromDomain = /@([^\s>]+)/.exec(env.RESEND_FROM_EMAIL || '')?.[1]?.toLowerCase() ?? null;
  const flags = { fromDomain, postalAddressSet: !!env.MAIL_POSTAL_ADDRESS?.trim(), cronSecretSet: !!env.CRON_SECRET };
  if (!env.RESEND_API_KEY) return { ...flags, keySet: false };
  const res = await doFetch('https://api.resend.com/domains', {
    method: 'GET',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return { ...flags, keySet: true, canListDomains: false, resendStatus: res.status };
  let list: Array<{ name?: unknown; status?: unknown }> = [];
  try { list = JSON.parse(await res.text()).data ?? []; } catch { /* treated as no domains */ }
  const domains = list.map((d) => ({ name: String(d.name ?? ''), status: String(d.status ?? '') }));
  return {
    ...flags,
    keySet: true,
    canListDomains: true,
    domains,
    fromDomainVerified: domains.some((d) => d.name.toLowerCase() === fromDomain && d.status === 'verified'),
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!authorized(req)) return res.status(401).json({ error: 'unauthorized' });
  res.setHeader('Cache-Control', 'no-store');
  try {
    return res.status(200).json(await mailHealth(process.env as MailEnv, fetch));
  } catch (err) {
    return res.status(502).json({ error: 'Resend did not answer', detail: err instanceof Error ? err.message : 'unknown' });
  }
}
