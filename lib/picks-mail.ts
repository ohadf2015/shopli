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
  wishlist_ids: string[] | null;
  picks_sent_at: Date | string | null;
  picks_sent_ids: SentPicks[] | null;
}

export interface RawSignals {
  orders: Array<{ distinct_id: string; product_id: string; created_at: string; click_path: string | null; click_placement: string | null }>;
  clicks: Array<{ distinct_id: string; product_id: string; at: string }>;
  watch: Array<{ email: string; product_id: string }>;
}

export interface Signal { productId: string; kind: SignalKind }

/**
 * Strongest first: bought, then clicked, then saved, each newest first. A purchase counts only when
 * the order matched a click on that same product; other matches are kept out of the picks but never claimed.
 */
export function signalsFor(sub: PicksSubscriber, raw: RawSignals): { signals: Signal[]; exclude: string[] } {
  const exclude = new Set<string>();
  const bought: Array<{ id: string; at: string }> = [];
  const clicked: Array<{ id: string; at: string }> = [];
  if (sub.distinct_id) {
    for (const o of raw.orders) {
      if (o.distinct_id !== sub.distinct_id) continue;
      const how = attributionOf(o);
      if (how === 'same_country') continue;
      exclude.add(o.product_id);
      if (how === 'click') bought.push({ id: o.product_id, at: String(o.created_at) });
    }
    for (const c of raw.clicks) {
      if (c.distinct_id !== sub.distinct_id) continue;
      exclude.add(c.product_id);
      clicked.push({ id: c.product_id, at: String(c.at) });
    }
  }
  const email = sub.email.toLowerCase();
  const saved = [...(sub.wishlist_ids ?? []), ...raw.watch.filter((w) => w.email === email).map((w) => w.product_id)];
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
export function recentlySent(history: SentPicks[] | null, now: Date): string[] {
  return (history ?? []).filter((h) => now.getTime() - Date.parse(h.at) < SENT_WINDOW_MS).flatMap((h) => h.ids);
}

export function nextHistory(history: SentPicks[] | null, ids: string[], now: Date): SentPicks[] {
  return [...(history ?? []), { at: now.toISOString(), ids }].slice(-SENT_KEEP);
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

const short = (t: string) => (t.length <= 50 ? t : `${t.slice(0, 50).replace(/\s+\S*$/, '')}...`);

export function buildPicksEmail(region: string, plan: PicksPlan): { subject: string; html: string; text: string } {
  const copy = mailCopy(region);
  const lead = plan.tier === 'similar' ? plan.seeds[0] : undefined;
  const subject = lead ? copy.picksSubject(short(lead.title)) : copy.popularSubject;
  const heading = lead ? copy.picksHeading : copy.popularHeading;
  const because = lead ? copy.because(lead.kind, short(lead.title)) : '';
  const price = (i: Recommendation) => (i.price != null ? fmtPrice(i.currency, i.price) : '');
  const html = [
    `<div dir="${getRegion(region).direction}" style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#111">`,
    `<h2 style="margin:0 0 8px">${escapeHtml(heading)}</h2>`,
    because ? `<p style="margin:0 0 16px;color:#555">${escapeHtml(because)}</p>` : '',
    ...plan.items.map(
      (i) =>
        '<div style="margin:0 0 16px;padding:12px;border:1px solid #e5e5e5;border-radius:8px">' +
        (i.imageUrl ? `<img src="${escapeHtml(i.imageUrl)}" alt="" width="160" style="display:block;max-width:160px;margin-bottom:8px">` : '') +
        `<div style="font-weight:600;margin-bottom:4px">${escapeHtml(i.title)}</div>` +
        (price(i) ? `<div style="margin-bottom:8px">${escapeHtml(price(i))}</div>` : '') +
        `<a href="${picksUrl(region, i.productId)}" style="color:#fff;background:#111;padding:8px 14px;border-radius:6px;text-decoration:none">${escapeHtml(copy.picksButton)}</a>` +
        '</div>',
    ),
    '</div>',
  ].join('');
  const text = [
    heading,
    ...(because ? [because] : []),
    '',
    ...plan.items.map((i) => `- ${i.title}${price(i) ? `, ${price(i)}` : ''}\n  ${picksUrl(region, i.productId)}`),
  ].join('\n');
  return { subject, html, text };
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  return `${user.slice(0, 1)}***@${domain ?? ''}`;
}
