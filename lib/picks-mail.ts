// Weekly "picks for you" email: what a subscriber did, turned into seeds, picks and one message.

import { attributionOf } from './affiliate-orders';
import { CatalogueRow, Recommendation, recommendFromCatalogue, RecommendTier, Seed } from './recommend';
import { mailCopy } from './mail-copy';
import { escapeHtml, fmtPrice } from './price-watch';
import { getRegion } from './regions';
import { SITE_URL } from './seo';
import type { Recipient } from './mail';

export const MAX_PICKS = 6;
export const MIN_PICKS = 3;
export const MAX_SEEDS = 5;
export const CLICK_DAYS = 60;
export const RESEND_GAP_MS = 6 * 86_400_000;
const SENT_KEEP = 8;
const SENT_WINDOW_MS = 8 * 7 * 86_400_000;

export type SignalKind = 'bought' | 'clicked' | 'saved';

export interface SentPicks { at: string; ids: string[] }

export interface PicksSubscriber extends Recipient {
  distinct_id: string | null;
  wishlist_ids: unknown;
  picks_sent_at: Date | string | null;
  picks_checked_at?: Date | string | null;
  picks_sent_ids: unknown;
  /** Active addresses sharing this distinct_id; its signals are used only when this is 1. */
  distinct_owners?: number | string;
}

export interface RawSignals {
  orders: Array<{ distinct_id: string; product_id: string; created_at: string; click_path: string | null; click_placement: string | null }>;
  clicks: Array<{ distinct_id: string; product_id: string; at: string }>;
  watch: Array<{ email: string; region: string; product_id: string }>;
}

export interface Signal { productId: string; kind: SignalKind }

/** Old rows may hold null, a non-array or numbers. */
export const idList = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x)) : []);

function sentHistory(v: unknown): SentPicks[] {
  return Array.isArray(v) ? v.filter((h) => h && Array.isArray(h.ids)).map((h) => ({ at: String(h.at), ids: idList(h.ids) })) : [];
}

/** True only when the stored click was on this product's own page, the one thing the order row can prove. */
export function provenPurchase(o: RawSignals['orders'][number]): boolean {
  if (attributionOf(o) !== 'click' || !o.click_path) return false;
  const m = /\/product\/(\d+)(?:[/?#]|$)/.exec(o.click_path);
  return m?.[1] === String(o.product_id);
}

/**
 * Strongest first: bought, then clicked, then saved, each newest first. "Bought" needs a proven
 * purchase; an order matched another way is kept out of the picks, and only a same-product click
 * counts as having looked at it.
 */
export function signalsFor(sub: PicksSubscriber, raw: RawSignals): { signals: Signal[]; exclude: string[] } {
  const exclude = new Set<string>();
  const bought: Array<{ id: string; at: string }> = [];
  const clicked: Array<{ id: string; at: string }> = [];
  // A distinct_id shared by several subscribers (one browser, two people) says nothing about either.
  if (sub.distinct_id && Number(sub.distinct_owners ?? 1) === 1) {
    for (const o of raw.orders) {
      if (o.distinct_id !== sub.distinct_id) continue;
      const how = attributionOf(o);
      if (how === 'same_country') continue;
      exclude.add(o.product_id);
      if (provenPurchase(o)) bought.push({ id: o.product_id, at: String(o.created_at) });
      else if (how === 'click') clicked.push({ id: o.product_id, at: String(o.created_at) });
    }
    for (const c of raw.clicks) {
      if (c.distinct_id !== sub.distinct_id) continue;
      exclude.add(c.product_id);
      clicked.push({ id: c.product_id, at: String(c.at) });
    }
  }
  const email = sub.email.toLowerCase();
  const saved = [
    ...idList(sub.wishlist_ids),
    ...raw.watch.filter((w) => w.email === email && w.region === sub.region).map((w) => String(w.product_id)),
  ];
  saved.forEach((id) => exclude.add(id));

  const newest = (a: { at: string }, b: { at: string }) => Date.parse(b.at) - Date.parse(a.at);
  const signals: Signal[] = [];
  const seen = new Set<string>();
  const add = (id: string, kind: SignalKind) => {
    if (seen.has(id)) return;
    seen.add(id);
    signals.push({ productId: id, kind });
  };
  bought.sort(newest).forEach((b) => add(b.id, 'bought'));
  clicked.sort(newest).forEach((c) => add(c.id, 'clicked'));
  saved.forEach((id) => add(id, 'saved'));
  return { signals, exclude: [...exclude] };
}

/** Product ids mailed in the last eight weeks. */
export function recentlySent(history: unknown, now: Date): string[] {
  return sentHistory(history).filter((h) => now.getTime() - Date.parse(h.at) < SENT_WINDOW_MS).flatMap((h) => h.ids);
}

export function nextHistory(history: unknown, ids: string[], now: Date): SentPicks[] {
  return [...sentHistory(history), { at: now.toISOString(), ids }].slice(-SENT_KEEP);
}

export interface PicksPlan {
  tier: RecommendTier;
  seeds: Array<Seed & { id: string; kind: SignalKind }>;
  items: Recommendation[];
}

/** Null when fewer than MIN_PICKS products are left: no email that week. */
export function planPicks(
  signals: Signal[],
  catalogue: CatalogueRow[],
  copies: Map<string, Seed>,
  opts: { exclude: string[]; spreadKey: string; now: Date },
): PicksPlan | null {
  const byId = new Map(catalogue.map((r) => [r.product_id, r]));
  const seeds: PicksPlan['seeds'] = [];
  for (const s of signals) {
    if (seeds.length >= MAX_SEEDS) break;
    const row = byId.get(s.productId);
    const from = row
      ? { title: row.title, price: row.price, currency: row.currency, categoryPath: row.category_path, collection: row.product_type }
      : copies.get(s.productId);
    if (from?.title) seeds.push({ ...from, id: s.productId, kind: s.kind });
  }
  const { tier, items } = recommendFromCatalogue(seeds, catalogue, {
    exclude: opts.exclude,
    limit: MAX_PICKS,
    spreadKey: opts.spreadKey,
    now: opts.now.getTime(),
  });
  return items.length < MIN_PICKS ? null : { tier, seeds: tier === 'similar' ? seeds : [], items };
}

export function picksUrl(region: string, productId: string): string {
  return `${SITE_URL}/${region}/product/${encodeURIComponent(productId)}?utm_source=shopli-email&utm_medium=email&utm_campaign=picks`;
}

/** Line breaks or control characters in a title must never reach a header. */
export const oneLine = (t: string) => String(t).replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim();
const short = (t: string, max = 50) => {
  const s = oneLine(t);
  return s.length <= max ? s : `${s.slice(0, max).replace(/\s+\S*$/, '')}...`;
};
const IMAGE_HOST = /(^|\.)(aliexpress-media\.com|alicdn\.com)$/;
/** Only https images on the hosts the site already loads. */
export function safeImage(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && IMAGE_HOST.test(u.hostname) ? u.href : null;
  } catch {
    return null;
  }
}

export function buildPicksEmail(region: string, plan: PicksPlan): { subject: string; html: string; text: string } {
  const copy = mailCopy(region);
  const lead = plan.tier === 'similar' ? plan.seeds[0] : undefined;
  const subject = lead ? copy.picksSubject(short(lead.title)) : copy.popularSubject;
  const heading = lead ? copy.picksHeading : copy.popularHeading;
  const because = lead ? copy.because(lead.kind, short(lead.title)) : '';
  const price = (i: Recommendation) => (i.price != null ? fmtPrice(i.currency, i.price) : '');
  const html = [
    `<div dir="${getRegion(region).direction}" style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#111">`,
    `<h2 style="margin:0 0 12px;font-size:22px;line-height:28px">${escapeHtml(heading)}</h2>`,
    because ? `<p style="margin:0 0 16px;color:#555">${escapeHtml(because)}</p>` : '',
    ...plan.items.map((i) => {
      const url = picksUrl(region, i.productId);
      const img = safeImage(i.imageUrl);
      return (
        '<div style="margin:0 0 12px;border:1px solid #e5e5e5;border-radius:10px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>' +
        (img
          ? `<td width="112" valign="top" style="padding:12px"><a href="${url}"><img src="${escapeHtml(img)}" alt="" width="112" height="112" style="display:block;border-radius:8px;object-fit:cover"></a></td>`
          : '') +
        '<td valign="top" style="padding:12px">' +
        `<a href="${url}" style="display:block;color:#141414;font-weight:600;font-size:15px;line-height:21px;text-decoration:none">${escapeHtml(short(i.title, 80))}</a>` +
        (price(i) ? `<div style="margin-top:6px;font-size:15px;line-height:21px">${escapeHtml(price(i))}</div>` : '') +
        `<div style="margin-top:12px"><a href="${url}" style="display:inline-block;color:#141414;background:#f58a1f;padding:9px 16px;border-radius:8px;font-weight:600;font-size:14px;line-height:18px;text-decoration:none">${escapeHtml(copy.picksButton)}</a></div>` +
        '</td></tr></table></div>'
      );
    }),
    `<p style="margin:16px 0 0;font-size:12px;line-height:18px;color:#555">${escapeHtml(copy.disclosure)}</p>`,
    '</div>',
  ].join('');
  const text = [
    heading,
    ...(because ? [because] : []),
    '',
    ...plan.items.map((i) => `- ${oneLine(i.title)}${price(i) ? `, ${price(i)}` : ''}\n  ${picksUrl(region, i.productId)}`),
    '',
    copy.disclosure,
  ].join('\n');
  return { subject, html, text };
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  return `${user.slice(0, 1)}***@${domain ?? ''}`;
}
