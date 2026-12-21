// The look every Shopli email shares: a dark header with the logo, a cream page
// and white cards. Built from tables with inline styles, because many mail apps
// drop <style> blocks and flexbox.

import { SITE_URL } from './seo';
import { getRegion } from './regions';

export function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const MAIL_FONT = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const PAGE = '#FBF7F0';
const INK = '#141414';
const MUTED = '#6B675F';
const LINE = '#E6DAC6';
const ORANGE = '#F28A1E';

/** Where buildMessage puts the unsubscribe footer, so it sits inside the page. */
export const FOOTER_SLOT = '<!--shopli-footer-->';

/** A price as the site writes it: the region's symbol, two decimals, kept left to right in Hebrew. */
export function mailPrice(region: string, price: number): string {
  return `<span dir="ltr" style="unicode-bidi:isolate">${escapeHtml(getRegion(region).currencySymbol)}${price.toFixed(2)}</span>`;
}

export function mailPriceText(region: string, price: number): string {
  return `${getRegion(region).currencySymbol}${price.toFixed(2)}`;
}

/** A full-width button. `dark` is the confirm button; the orange one sends people to a product. */
export function mailButton(href: string, label: string, dark = false): string {
  const bg = dark ? INK : ORANGE;
  const fg = dark ? '#FFFFFF' : INK;
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
    `<td align="center" bgcolor="${bg}" style="border-radius:12px">` +
    `<a href="${href}" style="display:block;padding:14px 16px;font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:${fg};text-decoration:none;border-radius:12px">${escapeHtml(label)}</a>` +
    '</td></tr></table>'
  );
}

/** A white card with a thin border, for one product or one ask. */
export function mailCard(inner: string): string {
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FFFFFF;border:1px solid ${LINE};border-radius:14px">` +
    `<tr><td style="padding:14px">${inner}</td></tr></table>`
  );
}

export function mailText(text: string, opts: { size?: number; color?: string; bold?: boolean; margin?: string } = {}): string {
  const { size = 14, color = INK, bold = false, margin = '0' } = opts;
  return `<p style="margin:${margin};font-family:${MAIL_FONT};font-size:${size}px;line-height:1.4;color:${color};font-weight:${bold ? 700 : 400}">${text}</p>`;
}

export const MAIL_MUTED = MUTED;

/** The page around an email: header, content, then the footer slot. `preheader` is the line inboxes show after the subject. */
export function mailShell(region: string, opts: { preheader: string; body: string }): string {
  const { lang, direction } = getRegion(region);
  const align = direction === 'rtl' ? 'right' : 'left';
  return (
    `<div lang="${lang}" dir="${direction}" style="margin:0;padding:0;background:${PAGE}">` +
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(opts.preheader)}</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAGE}" style="background:${PAGE}"><tr><td align="center" style="padding:0">` +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">' +
    `<tr><td bgcolor="${INK}" style="background:${INK};padding:14px 20px;text-align:${align}">` +
    `<a href="${SITE_URL}/${region}" style="text-decoration:none;font-family:${MAIL_FONT};font-size:18px;font-weight:800;color:#FFFFFF">` +
    `<span style="display:inline-block;width:20px;height:20px;border-radius:6px;background:${ORANGE};vertical-align:-3px"></span>&nbsp; shopli</a>` +
    '</td></tr>' +
    `<tr><td style="padding:20px;text-align:${align}">${opts.body}${FOOTER_SLOT}</td></tr>` +
    '</table></td></tr></table></div>'
  );
}
