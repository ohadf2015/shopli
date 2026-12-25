// Price-drop watch — fulfills the wishlist page's "get notified when prices
// drop on your saved items" promise. shopli_newsletter.wishlist_ids (captured
// since PR #32) is the input; this module snapshots a baseline price per
// (email, region, product_id) into shopli_price_watch, detects >=10% drops
// against that baseline, and hands ONE digest email per subscriber to an
// injected sender. The table self-creates on first use, same pattern as
// lib/newsletter.ts's ensureTable, so a fresh DB never 500s.
//
// All drop-detection logic is pure and unit-tested in tests/price-watch.test.ts;
// the Neon-backed store is injected behind WatchStore so the orchestration
// runs against an in-memory store in tests.

import { neon } from '@neondatabase/serverless';
import type { MailResult, Recipient } from './mail';
import type { ServerEvent } from './offsite-click';
import { chunkIds as chunks } from './chunk';
import { mailCopy } from './mail-copy';
import { getRegion } from './regions';
import { escapeHtml, MAIL_FONT, MAIL_MUTED, mailButton, mailCard, mailPrice, mailPriceText, mailShell, mailText } from './mail-layout';

/** A drop is last_price strictly under 90% of baseline — matches the
 *  movers-rail convention "no price_drop copy under a 10% drop" (PR #31).
 *  The rule lives in lib/price-drop-rule.ts so the product page can quote it. */
import { DROP_RATIO } from './price-drop-rule';
export { DROP_RATIO };
/** Minimum gap between alerts for the same (email, region, product). */
export const REALERT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
/** getProductsByIds caps at 4 ids per call (lib/aliexpress.ts). */
export const FETCH_CHUNK = 4;

export interface WatchRow {
  email: string;
  region: string;
  product_id: string;
  baseline_price: number;
  last_price: number;
  last_checked_at: string | Date | null;
  alerted_at: string | Date | null;
  /** The price the shopper asked for; null means the standard drop rule. */
  target_price?: number | null;
}

export interface Subscriber extends Recipient {
  wishlistIds: string[];
  /** The analytics id the visitor signed up with, so a sent alert joins their own history. */
  distinctId?: string | null;
}

/** One digest that went out: no address, only what the analytics need. */
export interface SentAlert {
  distinctId: string | null;
  region: string;
  productIds: string[];
  maxDropPct: number;
}

export interface FetchedPrice {
  id: string;
  title: string;
  price: number;
  currency: string;
  imageUrl?: string;
}

export interface DroppedItem {
  productId: string;
  title: string;
  baselinePrice: number;
  lastPrice: number;
  currency: string;
  url: string;
  imageUrl?: string;
}

/** Strictly-greater-than-10% drop; a drop of exactly 10% does not qualify,
 *  and non-positive prices (failed/empty fetches) never trigger. */
export function isPriceDrop(baselinePrice: number, lastPrice: number): boolean {
  return baselinePrice > 0 && lastPrice > 0 && lastPrice < baselinePrice * DROP_RATIO;
}

/** Whether a watched item has reached what its owner asked for: their own price, or else a real drop. */
export function reachedAlert(watch: Pick<WatchRow, 'baseline_price' | 'target_price'>, price: number): boolean {
  return watch.target_price ? price > 0 && price <= watch.target_price : isPriceDrop(watch.baseline_price, price);
}

/** True when this watch row may alert at `now`: never alerted, or the last
 *  alert is at least REALERT_COOLDOWN_MS old. */
export function shouldAlert(
  watch: { alerted_at: string | Date | null },
  now: Date,
): boolean {
  if (!watch.alerted_at) return true;
  const at = watch.alerted_at instanceof Date ? watch.alerted_at : new Date(watch.alerted_at);
  if (Number.isNaN(at.getTime())) return true;
  return now.getTime() - at.getTime() >= REALERT_COOLDOWN_MS;
}

export const chunkIds = (ids: string[], size: number = FETCH_CHUNK) => chunks(ids, size);

/** Region slugs are two lowercase letters; anything else falls back to eu so
 *  a malformed DB row can never produce a broken or off-site PDP link. */
export function safeRegion(region: unknown): string {
  const r = String(region || '').toLowerCase().trim();
  return /^[a-z]{2}$/.test(r) ? r : 'eu';
}

export function pdpUrl(region: string, productId: string): string {
  return `https://www.tryshopli.com/${safeRegion(region)}/product/${encodeURIComponent(productId)}`;
}

export { escapeHtml };

export function dropPercent(baselinePrice: number, lastPrice: number): number {
  if (baselinePrice <= 0) return 0;
  return Math.round((1 - lastPrice / baselinePrice) * 100);
}

export function fmtPrice(currency: string, price: number): string {
  const c = /^[A-Z]{3}$/.test(currency) ? currency : 'USD';
  return `${c} ${price.toFixed(2)}`;
}

/** A price in the region's own currency gets its symbol; any other keeps its code. */
function money(region: string, currency: string, price: number, html: boolean): string {
  const r = getRegion(region);
  if (currency === r.currency) return html ? mailPrice(region, price) : mailPriceText(region, price);
  return escapeHtml(fmtPrice(currency, price));
}

/** ONE digest per subscriber: every dropped item in a single email, each
 *  linking back to its PDP. Never one email per item. The "was" price is one
 *  we recorded, never the seller's list price. */
export function buildDigestEmail(
  region: string,
  items: DroppedItem[],
): { subject: string; html: string; text: string } {
  const copy = mailCopy(region);
  const pcts = items.map((it) => dropPercent(it.baselinePrice, it.lastPrice));
  const top = Math.max(0, ...pcts);
  const subject = copy.digestSubject(items.length, top);
  const heading = copy.digestHeading(items.length, top);
  const cards = items.map((it, i) => {
    const photo = it.imageUrl && /^https:\/\//.test(it.imageUrl)
      ? `<a href="${it.url}"><img src="${escapeHtml(it.imageUrl)}" alt="${escapeHtml(it.title)}" width="100%" style="display:block;width:100%;max-width:520px;height:auto;border-radius:10px;border:0;margin:0 0 12px"></a>`
      : '';
    const prices =
      `<p style="margin:0;font-family:${MAIL_FONT};line-height:1.3">` +
      `<span style="font-size:28px;font-weight:800;color:#141414">${money(region, it.currency, it.lastPrice, true)}</span>&nbsp;&nbsp;` +
      `<span style="font-size:15px;color:#8A857C;text-decoration:line-through">${money(region, it.currency, it.baselinePrice, true)}</span>&nbsp;&nbsp;` +
      `<span style="display:inline-block;font-size:13px;font-weight:700;color:#0F6B5F;background:#DDF2EE;border-radius:999px;padding:3px 9px">${escapeHtml(copy.digestLess(pcts[i]))}</span></p>`;
    const was = escapeHtml(copy.digestWas).replace('{price}', money(region, it.currency, it.baselinePrice, true));
    return mailCard(
      photo +
      mailText(escapeHtml(it.title), { size: 15, bold: true, margin: '0 0 6px' }) +
      prices +
      mailText(was, { size: 13, color: MAIL_MUTED, margin: '8px 0 14px' }) +
      mailButton(it.url, copy.digestButton),
    );
  });
  const html = mailShell(region, {
    preheader: items.length === 1 ? `${items[0].title}` : subject,
    body:
      mailText(escapeHtml(copy.digestKicker), { size: 13, color: MAIL_MUTED, margin: '0 0 4px' }) +
      `<h1 style="margin:0 0 16px;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;color:#141414">${escapeHtml(heading)}</h1>` +
      cards.join('<div style="height:14px;line-height:14px">&nbsp;</div>') +
      mailText(escapeHtml(copy.digestCheck), { size: 12, color: MAIL_MUTED, margin: '14px 0 0' }) +
      mailText(escapeHtml(copy.disclosure), { size: 12, color: MAIL_MUTED, margin: '6px 0 0' }),
  });
  const text = [
    subject,
    '',
    ...items.map((it, i) =>
      `- ${it.title}: ${copy.digestLine(money(region, it.currency, it.baselinePrice, false), money(region, it.currency, it.lastPrice, false), pcts[i])}\n  ${it.url}`),
    '',
    copy.digestCheck,
    copy.disclosure,
  ].join('\n');
  return { subject, html, text };
}

/** Storage behind the orchestration — the Neon implementation is below,
 *  tests inject an in-memory one. */
export interface WatchStore {
  loadSubscribers(limit: number): Promise<Subscriber[]>;
  loadWatch(email: string, region: string): Promise<Map<string, WatchRow>>;
  upsertWatch(row: WatchRow): Promise<void>;
}

export interface PriceDropDeps {
  fetchPrices: (ids: string[], region: string) => Promise<FetchedPrice[]>;
  /** Our own recent record of a price, for an item the live lookup did not answer. */
  storedPrice?: (id: string, region: string) => Promise<FetchedPrice | null>;
  sendEmail: (to: Subscriber, subject: string, html: string, text: string) => Promise<MailResult>;
  /** Dry run: detect and count, but never send and never touch alerted_at. */
  dryRun?: boolean;
  /** Max subscribers processed this run (default 200). */
  limit?: number;
  /** Soft deadline in ms — stops starting new subscribers past it (default 240s). */
  deadlineMs?: number;
  now?: Date;
}

export interface PriceDropResult {
  ok: boolean;
  dryRun: boolean;
  subscribers: number;
  productsChecked: number;
  baselinesSnapshotted: number;
  drops: number;
  emailsSent: number;
  emailsWouldSend: number;
  sendFailures: number;
  /** Not sent because a mail rule refused it (see lib/mail.ts); not a failure. */
  refused: number;
  skippedDeadline: boolean;
  ms: number;
  alerts: SentAlert[];
  /** Items checked with our own recorded price because the live lookup gave none. */
  pricedFromRecord: number;
  /** Items with no price from either source, as "region:product_id". */
  unpriced: string[];
}

export async function runPriceDropAlerts(
  store: WatchStore,
  deps: PriceDropDeps,
): Promise<PriceDropResult> {
  const started = Date.now();
  const now = deps.now || new Date();
  const limit = Math.max(1, Math.min(1000, deps.limit ?? 200));
  const deadlineMs = deps.deadlineMs ?? 240_000;
  const dryRun = deps.dryRun === true;
  const result: PriceDropResult = {
    ok: true,
    dryRun,
    subscribers: 0,
    productsChecked: 0,
    baselinesSnapshotted: 0,
    drops: 0,
    emailsSent: 0,
    emailsWouldSend: 0,
    sendFailures: 0,
    refused: 0,
    skippedDeadline: false,
    ms: 0,
    alerts: [],
    pricedFromRecord: 0,
    unpriced: [],
  };

  const subscribers = await store.loadSubscribers(limit);
  for (const sub of subscribers) {
    if (Date.now() - started > deadlineMs) {
      result.skippedDeadline = true;
      break;
    }
    const ids = [...new Set(sub.wishlistIds)].filter((id) => /^\d{6,20}$/.test(id)).slice(0, 50);
    if (!ids.length) continue;
    result.subscribers++;
    const region = safeRegion(sub.region);

    const fetched = new Map<string, FetchedPrice>();
    for (const chunk of chunkIds(ids)) {
      const list = await deps.fetchPrices(chunk, region).catch(() => [] as FetchedPrice[]);
      for (const p of list) {
        if (p && p.id && p.price > 0) fetched.set(p.id, p);
      }
    }
    for (const id of ids) {
      if (fetched.has(id)) continue;
      const kept = deps.storedPrice ? await deps.storedPrice(id, region).catch(() => null) : null;
      if (kept && kept.price > 0) {
        fetched.set(id, { ...kept, id });
        result.pricedFromRecord++;
      } else {
        result.unpriced.push(`${region}:${id}`);
      }
    }
    if (!fetched.size) continue;

    const watch = await store.loadWatch(sub.email, region);
    const drops: DroppedItem[] = [];

    for (const [id, p] of fetched) {
      result.productsChecked++;
      const existing = watch.get(id);
      if (!existing) {
        // First sight: snapshot the baseline, never alert on it.
        await store.upsertWatch({
          email: sub.email,
          region,
          product_id: id,
          baseline_price: p.price,
          last_price: p.price,
          last_checked_at: now,
          alerted_at: null,
        });
        result.baselinesSnapshotted++;
        continue;
      }
      const dropped = reachedAlert(existing, p.price);
      await store.upsertWatch({
        ...existing,
        last_price: p.price,
        last_checked_at: now,
      });
      if (dropped && shouldAlert(existing, now)) {
        result.drops++;
        drops.push({
          productId: id,
          title: p.title,
          baselinePrice: existing.baseline_price,
          lastPrice: p.price,
          currency: p.currency,
          url: pdpUrl(region, id),
          imageUrl: p.imageUrl,
        });
      }
    }

    if (!drops.length) continue;
    if (dryRun) {
      result.emailsWouldSend++;
      continue;
    }
    const digest = buildDigestEmail(region, drops);
    const sent = await deps.sendEmail(sub, digest.subject, digest.html, digest.text);
    if (sent.ok === true) {
      result.emailsSent++;
      result.alerts.push({
        distinctId: sub.distinctId ?? null,
        region,
        productIds: drops.map((d) => d.productId),
        maxDropPct: Math.max(...drops.map((d) => dropPercent(d.baselinePrice, d.lastPrice))),
      });
      // Mark alerted AND re-anchor the baseline at the alert price: a product
      // that stays cheap must not re-alert every 7 days forever — the next
      // alert requires a FURTHER >=10% drop from the alerted price. A chosen
      // price is met once, so it is cleared too.
      for (const d of drops) {
        const row = watch.get(d.productId);
        if (!row) continue;
        await store.upsertWatch({
          ...row,
          baseline_price: d.lastPrice,
          last_price: d.lastPrice,
          last_checked_at: now,
          alerted_at: now,
          target_price: null,
        });
      }
    } else if (sent.reason === 'send_failed') {
      result.sendFailures++;
    } else {
      result.refused++;
    }
  }

  result.ok = result.sendFailures === 0;
  result.ms = Date.now() - started;
  return result;
}

/**
 * Records a baseline for each signed-up item at the price we see now, so the
 * threshold the product page quoted is the one the daily check holds it to.
 * With `overwrite` (the product page's alert, which quotes today's price) an
 * item already watched is re-anchored too; otherwise only new items are added.
 * An item already alerted keeps its alerted_at, so signing up again without a
 * price of one's own cannot skip the cooldown.
 */
export async function seedBaselines(
  store: Pick<WatchStore, 'loadWatch' | 'upsertWatch'>,
  email: string,
  region: string,
  prices: FetchedPrice[],
  opts: { overwrite?: boolean; target?: number | null; now?: Date } = {},
): Promise<number> {
  const now = opts.now ?? new Date();
  const r = safeRegion(region);
  const watch = await store.loadWatch(email, r);
  let seeded = 0;
  for (const p of prices) {
    if (!p || !/^\d{6,20}$/.test(p.id) || !(p.price > 0)) continue;
    const existing = watch.get(p.id);
    if (existing && !opts.overwrite) continue;
    await store.upsertWatch({
      email,
      region: r,
      product_id: p.id,
      baseline_price: p.price,
      last_price: p.price,
      last_checked_at: now,
      // A newly chosen price is under today's, so only a real move can meet it and the cooldown would just hide it.
      alerted_at: opts.target ? null : existing?.alerted_at ?? null,
      target_price: opts.target ?? null,
    });
    seeded++;
  }
  return seeded;
}

/**
 * What a run reports to analytics: one price_drop_run per run, so a day with
 * no event means the check did not run, and one price_alert_sent per digest.
 * Addresses never leave the database.
 */
export function priceDropEvents(result: PriceDropResult, now: Date = new Date()): ServerEvent[] {
  const ts = now.toISOString();
  const run: ServerEvent = {
    event: 'price_drop_run',
    distinctId: 'shopli-cron',
    timestamp: ts,
    insertId: `price_drop_run:${ts}`,
    props: {
      dry_run: result.dryRun,
      subscribers: result.subscribers,
      products_checked: result.productsChecked,
      baselines_snapshotted: result.baselinesSnapshotted,
      drops: result.drops,
      emails_sent: result.emailsSent,
      emails_would_send: result.emailsWouldSend,
      send_failures: result.sendFailures,
      refused: result.refused,
      skipped_deadline: result.skippedDeadline,
      ms: result.ms,
      priced_from_record: result.pricedFromRecord,
      unpriced: result.unpriced.length,
      unpriced_items: result.unpriced.slice(0, 20),
    },
  };
  const alerts = result.alerts.map((a, i): ServerEvent => ({
    event: 'price_alert_sent',
    distinctId: a.distinctId || `price-alert:${ts}:${i}`,
    timestamp: ts,
    insertId: `price_alert_sent:${ts}:${i}`,
    props: { region: a.region, product_ids: a.productIds, items: a.productIds.length, max_drop_pct: a.maxDropPct },
  }));
  return [run, ...alerts];
}

// ---------------------------------------------------------------------------
// Neon-backed store
// ---------------------------------------------------------------------------

type Sql = ReturnType<typeof neon>;

let watchTableReady = false;

export async function ensureWatchTable(sql: Sql): Promise<void> {
  if (watchTableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS shopli_price_watch (
      email TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'eu',
      product_id TEXT NOT NULL,
      baseline_price DOUBLE PRECISION NOT NULL,
      last_price DOUBLE PRECISION NOT NULL,
      last_checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      alerted_at TIMESTAMPTZ,
      PRIMARY KEY (email, region, product_id)
    )
  `;
  await sql`ALTER TABLE shopli_price_watch ADD COLUMN IF NOT EXISTS target_price DOUBLE PRECISION`;
  watchTableReady = true;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/**
 * The subscribers one daily run takes. Steps of about 0.618 of the list spread the daily starts evenly over it,
 * so a run that its deadline cuts short still reaches everyone within days.
 */
export function todaysTurn<T>(all: T[], limit: number, now = Date.now()): T[] {
  if (!all.length) return [];
  let step = Math.max(1, Math.round(all.length * 0.618));
  while (gcd(step, all.length) > 1) step--;
  const start = (Math.floor(now / 86_400_000) * step) % all.length;
  return [...all.slice(start), ...all.slice(0, start)].slice(0, limit);
}

export function createNeonWatchStore(sql: Sql): WatchStore {
  return {
    async loadSubscribers(limit: number): Promise<Subscriber[]> {
      const rows = await sql`
        SELECT id, email, region, country, subscribed_at, consent_at, confirmed_at, unsubscribed_at, confirm_sent_at, wishlist_ids, distinct_id
        FROM shopli_newsletter
        WHERE wishlist_ids IS NOT NULL AND unsubscribed_at IS NULL AND confirmed_at IS NOT NULL
        ORDER BY id
      `;
      const out: Subscriber[] = [];
      for (const r of rows as any[]) {
        const raw = r.wishlist_ids;
        const ids = Array.isArray(raw) ? raw.map((x: unknown) => String(x)) : [];
        if (ids.length) {
          out.push({
            ...r,
            email: String(r.email),
            region: String(r.region),
            wishlistIds: ids,
            distinctId: typeof r.distinct_id === 'string' ? r.distinct_id : null,
          });
        }
      }
      return todaysTurn(out, limit);
    },
    async loadWatch(email: string, region: string): Promise<Map<string, WatchRow>> {
      const rows = await sql`
        SELECT email, region, product_id, baseline_price, last_price, last_checked_at, alerted_at, target_price
        FROM shopli_price_watch
        WHERE email = ${email} AND region = ${region}
      `;
      const map = new Map<string, WatchRow>();
      for (const r of rows as any[]) {
        map.set(String(r.product_id), {
          email: String(r.email),
          region: String(r.region),
          product_id: String(r.product_id),
          baseline_price: Number(r.baseline_price),
          last_price: Number(r.last_price),
          last_checked_at: r.last_checked_at ?? null,
          alerted_at: r.alerted_at ?? null,
          target_price: r.target_price == null ? null : Number(r.target_price),
        });
      }
      return map;
    },
    async upsertWatch(row: WatchRow): Promise<void> {
      await sql`
        INSERT INTO shopli_price_watch
          (email, region, product_id, baseline_price, last_price, last_checked_at, alerted_at, target_price)
        VALUES (
          ${row.email}, ${row.region}, ${row.product_id},
          ${row.baseline_price}, ${row.last_price},
          ${row.last_checked_at ? new Date(row.last_checked_at) : new Date()},
          ${row.alerted_at ? new Date(row.alerted_at) : null},
          ${row.target_price ?? null}
        )
        ON CONFLICT (email, region, product_id) DO UPDATE SET
          baseline_price = EXCLUDED.baseline_price,
          last_price = EXCLUDED.last_price,
          last_checked_at = EXCLUDED.last_checked_at,
          alerted_at = EXCLUDED.alerted_at,
          target_price = EXCLUDED.target_price
      `;
    },
  };
}
