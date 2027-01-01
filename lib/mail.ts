import { createHmac, timingSafeEqual } from 'crypto';
import { SITE_URL } from './seo';
import { getRegion, isValidRegion } from './regions';
import { mailCopy } from './mail-copy';
import { escapeHtml, FOOTER_SLOT, MAIL_FONT, MAIL_MUTED, mailButton, mailCard, mailPrice, mailPriceText, mailShell, mailText } from './mail-layout';
import { alertBelow } from './price-drop-rule';

/** The contact address the privacy page publishes. */
export const CONTACT_EMAIL = 'ohadf2015@gmail.com';
const IL_AD_WORD = 'פרסומת';

/** `change` asks the owner of a known address to approve something new on it. */
export type MailKind = 'confirm' | 'change' | 'alert' | 'marketing';
export type MailRefusal =
  | 'invalid_email'
  | 'unsubscribed'
  | 'already_confirmed'
  | 'no_consent'
  | 'not_confirmed'
  | 'no_postal_address'
  | 'not_configured';
export type MailResult =
  | { ok: true; id: string | null }
  | { ok: false; reason: MailRefusal }
  | { ok: false; reason: 'send_failed'; status: number; body: string };

type When = Date | string | null | undefined;

/** A shopli_newsletter row, as far as sending needs it. */
export interface Recipient {
  id: number | string;
  email: string;
  region: string;
  country?: string | null;
  subscribed_at?: When;
  consent_at?: When;
  confirmed_at?: When;
  unsubscribed_at?: When;
}

export interface MailInput {
  to: Recipient;
  kind: MailKind;
  subject: string;
  html: string;
  text: string;
}

export interface MailEnv {
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  CRON_SECRET?: string;
  MAIL_POSTAL_ADDRESS?: string;
}

export type MailFetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const EMAIL_RE = /^[^\s@<>,;:"'()[\]\\]+@[^\s@<>,;:"'()[\]\\]+\.[a-z]{2,}$/i;

export function isValidEmail(s: unknown): s is string {
  return typeof s === 'string' && s.length <= 254 && EMAIL_RE.test(s);
}

export type TokenPurpose = 'confirm' | 'unsubscribe';

function signature(id: string, purpose: TokenPurpose | 'change' | 'owner', secret: string): string {
  const key = createHmac('sha256', secret).update('shopli mail link').digest();
  return createHmac('sha256', key).update(`${purpose}:${id}`).digest('base64url');
}

export function signToken(id: number | string, purpose: TokenPurpose, secret: string): string {
  return `${id}.${signature(String(id), purpose, secret)}`;
}

/** The subscriber id a token was signed for, or null. */
export function verifyToken(token: unknown, purpose: TokenPurpose, secret: string | undefined): string | null {
  if (typeof token !== 'string' || !secret) return null;
  const m = /^(\d{1,18})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return null;
  return sameText(signature(m[1], purpose, secret), m[2]) ? m[1] : null;
}

function sameText(a: string, b: string): boolean {
  const [want, got] = [Buffer.from(a), Buffer.from(b)];
  return want.length === got.length && timingSafeEqual(want, got);
}

/** What a mailed link adds to a row once its owner presses the button. */
export interface Change {
  deals?: boolean;
  items?: string[];
  /** The first item at the price seen when it was asked for, and the price to alert at. */
  first?: { id: string; price: number; target: number };
}

const CHANGE_MS = 7 * 86_400_000;

/** The link carries the change itself, so nothing asked for later can alter what it does. */
export function signChange(id: number | string, change: Change, secret: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ id: String(id), change, until: now + CHANGE_MS })).toString('base64url');
  return `${body}.${signature(body, 'change', secret)}`;
}

export function verifyChange(token: unknown, secret: string | undefined, now = Date.now()): { id: string; change: Change } | null {
  if (typeof token !== 'string' || !secret) return null;
  const [body, sig, rest] = token.split('.');
  if (!body || !sig || rest !== undefined || !sameText(signature(body, 'change', secret), sig)) return null;
  const { id, change, until } = JSON.parse(Buffer.from(body, 'base64url').toString());
  return until > now ? { id, change } : null;
}

const OWNER_COOKIE = 'shopli_mail';

/** Remembers, in the browser a mailed link was opened in, that this address is its visitor's own. */
export const ownerCookie = (email: string, secret: string): string =>
  `${OWNER_COOKIE}=${signature(email.toLowerCase(), 'owner', secret)}; Path=/api/newsletter; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`;

export function ownsAddress(cookies: string | undefined, email: string, secret: string | undefined): boolean {
  const got = new RegExp(`(?:^|;\\s*)${OWNER_COOKIE}=([A-Za-z0-9_-]{43})(?:;|$)`).exec(cookies ?? '')?.[1];
  return !!got && !!secret && sameText(signature(email.toLowerCase(), 'owner', secret), got);
}

const time = (w: When) => (w ? new Date(w).getTime() : 0);

export function isIsraeli(to: Recipient): boolean {
  return to.country ? to.country.toUpperCase() === 'IL' : to.region === 'il';
}

function refusal(to: Recipient, kind: MailKind, env: MailEnv): MailRefusal | null {
  if (!isValidEmail(to.email)) return 'invalid_email';
  // A confirmation may reach an unsubscribed row only when the address signed up again afterwards.
  const asks = kind === 'confirm' || kind === 'change';
  const resubscribed = time(to.subscribed_at) > time(to.unsubscribed_at);
  if (to.unsubscribed_at && !(asks && resubscribed)) return 'unsubscribed';
  if (kind === 'confirm' && to.confirmed_at) return 'already_confirmed';
  if (kind === 'marketing' && !to.consent_at) return 'no_consent';
  if (!asks && !to.confirmed_at) return 'not_confirmed';
  if (kind === 'marketing' && !env.MAIL_POSTAL_ADDRESS?.trim()) return 'no_postal_address';
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL || !env.CRON_SECRET) return 'not_configured';
  return null;
}

export function unsubscribeUrl(to: Recipient, secret: string): string {
  return `${SITE_URL}/api/newsletter/unsubscribe?t=${signToken(to.id, 'unsubscribe', secret)}`;
}

/** The Resend payload: subject rule, footer and unsubscribe headers applied. */
export function buildMessage(input: MailInput, env: MailEnv) {
  const { to, kind } = input;
  const copy = mailCopy(to.region);
  const unsub = unsubscribeUrl(to, env.CRON_SECRET || '');
  const subject =
    kind === 'marketing' && isIsraeli(to) && !input.subject.startsWith(IL_AD_WORD)
      ? `${IL_AD_WORD}: ${input.subject}`
      : input.subject;
  const sender = kind === 'marketing' ? copy.footerSender(String(env.MAIL_POSTAL_ADDRESS).trim(), CONTACT_EMAIL) : '';
  const dir = getRegion(to.region).direction;
  const inShell = input.html.includes(FOOTER_SLOT);
  const footer =
    `<p dir="${dir}" style="font-family:${inShell ? MAIL_FONT : 'Arial,sans-serif'};color:#888;font-size:12px;line-height:1.45;max-width:560px;margin:24px auto 0">` +
    `${escapeHtml(copy.footerWhy)} <a href="${unsub}" style="color:#888">${escapeHtml(copy.footerUnsubscribe)}</a>` +
    (sender ? `<br>${escapeHtml(sender)}` : '') +
    '</p>';
  const html = inShell ? input.html.replace(FOOTER_SLOT, footer) : input.html + footer;
  const text = `${input.text}\n\n${copy.footerWhy}\n${copy.footerUnsubscribe}: ${unsub}${sender ? `\n${sender}` : ''}`;
  return {
    from: env.RESEND_FROM_EMAIL || '',
    to: [to.email],
    subject,
    html,
    text,
    headers: {
      'List-Unsubscribe': `<${unsub}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}

/** The only way the site emails shoppers. Refuses, with a reason, whenever a rule is not met. */
export async function sendMail(
  input: MailInput,
  deps: { fetch?: MailFetch; env?: MailEnv } = {},
): Promise<MailResult> {
  const env: MailEnv = deps.env ?? (process.env as MailEnv);
  const reason = refusal(input.to, input.kind, env);
  if (reason) {
    console.warn(`[MAIL] ${input.kind} to subscriber ${input.to.id} refused: ${reason}`);
    return { ok: false, reason };
  }
  const doFetch: MailFetch = deps.fetch ?? fetch;
  try {
    const res = await doFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildMessage(input, env)),
      signal: AbortSignal.timeout(30_000),
    });
    const body = await res.text().catch(() => '');
    if (!res.ok) {
      console.error(`[MAIL] ${input.kind} to subscriber ${input.to.id}: resend ${res.status} ${body.slice(0, 300)}`);
      return { ok: false, reason: 'send_failed', status: res.status, body };
    }
    let id: string | null = null;
    try { id = JSON.parse(body).id ?? null; } catch { /* Resend answered ok without JSON */ }
    return { ok: true, id };
  } catch (err) {
    const body = err instanceof Error ? err.message : String(err);
    console.error(`[MAIL] ${input.kind} to subscriber ${input.to.id}: ${body}`);
    return { ok: false, reason: 'send_failed', status: 0, body };
  }
}

/** A plain note to the site's owner, such as a sign-in code. Shoppers only ever get mail through sendMail. */
export async function sendOwnerMail(to: string, subject: string, text: string, env: MailEnv = process.env as MailEnv, doFetch: MailFetch = fetch): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    console.error('[MAIL] owner mail: not configured');
    return false;
  }
  try {
    const res = await doFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.RESEND_FROM_EMAIL, to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`[MAIL] owner mail: resend ${res.status}`);
    return res.ok;
  } catch (err) {
    console.error(`[MAIL] owner mail: ${err instanceof Error ? err.message : err}`);
    return false;
  }
}

/** The item a price-alert sign-up is for, looked up when the visitor signed up. */
export interface ConfirmItem {
  title: string;
  price: number;
  imageUrl?: string;
  /** The price the shopper picked, when they picked one. */
  target?: number | null;
}

const confirmUrl = (token: string) => `${SITE_URL}/api/newsletter/confirm?t=${token}`;

/** What the owner approves by confirming: the address, and deal alerts when they were asked for. */
export const confirmAsk = (row: Recipient): string => {
  const c = mailCopy(row.region);
  return row.consent_at ? `${c.confirmIntro} ${c.consentDeals}` : c.confirmIntro;
};

/** A change in words: plain lines, and item lists under a heading. */
export interface ChangeText {
  lines: string[];
  lists: Array<{ heading: string; items: Array<{ title: string; url: string }> }>;
}

export function changeHtml(t: ChangeText): string {
  return t.lines.map((l) => mailText(escapeHtml(l), { size: 15, margin: '0 0 12px' })).join('') +
    t.lists.map((l) =>
      mailText(escapeHtml(l.heading), { size: 14, bold: true, margin: '0 0 4px' }) +
      `<ul style="margin:0 0 14px;padding:0 20px;font-family:${MAIL_FONT};font-size:14px;line-height:1.45">` +
      l.items.map((i) => `<li><a href="${escapeHtml(i.url)}" style="color:#141414">${escapeHtml(i.title)}</a></li>`).join('') + '</ul>',
    ).join('');
}

export function changeMail(to: Recipient, secret: string, change: Change, t: ChangeText): { subject: string; html: string; text: string } {
  const c = mailCopy(to.region).change;
  const url = confirmUrl(signChange(to.id, change, secret));
  return {
    subject: c.title,
    html: mailShell(to.region, {
      preheader: t.lines[0] ?? t.lists[0]?.heading ?? c.intro,
      body:
        `<h1 style="margin:0 0 8px;font-family:${MAIL_FONT};font-size:22px;line-height:1.25;color:#141414">${escapeHtml(c.title)}</h1>` +
        mailText(escapeHtml(c.intro), { size: 15, margin: '0 0 12px' }) + changeHtml(t) +
        mailButton(url, c.button, true) + mailText(escapeHtml(c.ignore), { size: 12, color: MAIL_MUTED, margin: '12px 0 0' }),
    }),
    text: [c.intro, ...t.lines, ...t.lists.map((l) => [l.heading, ...l.items.map((i) => `- ${i.title}: ${i.url}`)].join('\n')), url, '', c.ignore].join('\n'),
  };
}

export function confirmMail(to: Recipient, secret: string, item?: ConfirmItem | null): { subject: string; html: string; text: string } {
  const copy = mailCopy(to.region);
  const url = confirmUrl(signToken(to.id, 'confirm', secret));
  const ignore = mailText(escapeHtml(copy.confirmIgnore), { size: 12, color: MAIL_MUTED, margin: '12px 0 0' });
  const deals = to.consent_at ? copy.consentDeals : '';
  if (item && item.price > 0 && item.title) {
    const at = item.target ?? alertBelow(item.price);
    const promise = item.target ? copy.confirmAlertTarget : copy.confirmAlertItem;
    const thumb = item.imageUrl && /^https:\/\//.test(item.imageUrl)
      ? `<td width="72" valign="top" style="padding:0 12px 0 0"><img src="${escapeHtml(item.imageUrl)}" alt="" width="64" height="64" style="display:block;width:64px;height:64px;object-fit:cover;border-radius:10px;border:0"></td>`
      : '';
    const card = mailCard(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${thumb}<td valign="top">` +
      mailText(escapeHtml(item.title), { size: 14, bold: true, margin: '0 0 4px' }) +
      mailText(escapeHtml(promise).replace('{price}', mailPrice(to.region, at)), { size: 13, color: MAIL_MUTED }) +
      '</td></tr></table>',
    );
    return {
      subject: copy.confirmSubject,
      html: mailShell(to.region, {
        preheader: promise.replace('{price}', mailPriceText(to.region, at)),
        body:
          `<h1 style="margin:0 0 14px;font-family:${MAIL_FONT};font-size:22px;line-height:1.25;color:#141414">${escapeHtml(copy.confirmAlertTitle)}</h1>` +
          card + '<div style="height:14px;line-height:14px">&nbsp;</div>' +
          (deals && mailText(escapeHtml(deals), { size: 15, margin: '0 0 14px' })) +
          mailButton(url, copy.confirmAlertButton, true) + ignore,
      }),
      text: `${copy.confirmAlertTitle}\n${item.title}\n${promise.replace('{price}', mailPriceText(to.region, at))}\n${deals && `${deals}\n`}${url}\n\n${copy.confirmIgnore}`,
    };
  }
  const ask = confirmAsk(to);
  return {
    subject: copy.confirmSubject,
    html: mailShell(to.region, {
      preheader: ask,
      body:
        `<h1 style="margin:0 0 8px;font-family:${MAIL_FONT};font-size:22px;line-height:1.25;color:#141414">${escapeHtml(copy.confirmSubject)}</h1>` +
        mailText(escapeHtml(ask), { size: 15, margin: '0 0 16px' }) +
        mailButton(url, copy.confirmButton, true) + ignore,
    }),
    text: `${ask}\n${url}\n\n${copy.confirmIgnore}`,
  };
}

/** The small HTML page the confirm and unsubscribe links land on. `extra` is HTML. */
export function mailPage(region: string, title: string, body: string, extra = ''): string {
  const { lang, direction } = getRegion(region);
  const copy = mailCopy(region);
  return `<!DOCTYPE html><html lang="${lang}" dir="${direction}"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">` +
    `<title>${escapeHtml(title)} | Shopli</title></head>` +
    '<body style="font-family:system-ui,Arial,sans-serif;max-width:480px;margin:64px auto;padding:0 16px;color:#111">' +
    `<h1 style="font-size:22px">${escapeHtml(title)}</h1><p>${escapeHtml(body)}</p>${extra}` +
    `<p style="margin-top:32px"><a href="${SITE_URL}/${isValidRegion(region) ? region : 'eu'}" style="color:#555">${escapeHtml(copy.backToSite)}</a></p>` +
    '</body></html>';
}
