// The admin's view of email sign-ups: who asked, for which products, and where each
// price alert stands. Holds shoppers' addresses, so only the admin API reads it.

export interface AlertItem {
  productId: string;
  title: string | null;
  /** The price the alert started from, or null before the first check. */
  baseline: number | null;
  lastPrice: number | null;
  lastCheckedAt: string | null;
  alertedAt: string | null;
  /** The price the shopper picked, when they picked one. */
  target: number | null;
}

export interface Signup {
  email: string;
  region: string;
  source: string;
  country: string | null;
  subscribedAt: string | null;
  /** When the confirmation email went out; null when none was ever sent. */
  confirmSentAt: string | null;
  status: 'active' | 'waiting_confirm' | 'unsubscribed';
  /** Asked to be told about products, rather than only for deals by email. */
  wantsAlerts: boolean;
  items: AlertItem[];
}

type When = string | Date | null | undefined;
const iso = (w: When) => (w ? new Date(w).toISOString() : null);
const num = (v: unknown) => (v == null ? null : Number(v));

export interface SubscriberRow {
  email: string;
  region: string;
  source: string;
  country: string | null;
  subscribed_at: When;
  confirmed_at: When;
  confirm_sent_at?: When;
  unsubscribed_at: When;
  wishlist_ids: unknown;
}

export interface WatchRowLite {
  email: string;
  region: string;
  product_id: string;
  baseline_price: unknown;
  last_price: unknown;
  last_checked_at: When;
  alerted_at: When;
  target_price: unknown;
}

export interface TitleRow { region: string; product_id: string; title: string | null }

const ALERT_SOURCES = ['shopli_price_alert', 'shopli_wishlist'];
const itemIds = (s: SubscriberRow): string[] => (Array.isArray(s.wishlist_ids) ? s.wishlist_ids.map(String) : []);

/** Joins sign-ups to their watch rows. Newest sign-up first; active ones before the rest. */
export function buildSignups(subs: SubscriberRow[], watch: WatchRowLite[], titles: TitleRow[] = []): Signup[] {
  const titleOf = new Map(titles.map((t) => [`${t.region}|${t.product_id}`, t.title]));
  const byKey = new Map<string, WatchRowLite>();
  for (const w of watch) byKey.set(`${w.email.toLowerCase()}|${w.region}|${w.product_id}`, w);
  const rank = { active: 0, waiting_confirm: 1, unsubscribed: 2 } as const;
  return subs
    .map((s): Signup => {
      const ids = itemIds(s);
      const status = s.unsubscribed_at ? 'unsubscribed' : s.confirmed_at ? 'active' : 'waiting_confirm';
      return {
        email: s.email,
        region: s.region,
        source: s.source,
        country: s.country ?? null,
        subscribedAt: iso(s.subscribed_at),
        confirmSentAt: iso(s.confirm_sent_at),
        status,
        wantsAlerts: ids.length > 0 || ALERT_SOURCES.includes(s.source),
        items: ids.map((id) => {
          const w = byKey.get(`${s.email.toLowerCase()}|${s.region}|${id}`);
          return {
            productId: id,
            title: titleOf.get(`${s.region}|${id}`) ?? null,
            baseline: num(w?.baseline_price),
            lastPrice: num(w?.last_price),
            lastCheckedAt: iso(w?.last_checked_at),
            alertedAt: iso(w?.alerted_at),
            target: num(w?.target_price),
          };
        }),
      };
    })
    .sort((a, b) => rank[a.status] - rank[b.status] || String(b.subscribedAt).localeCompare(String(a.subscribedAt)));
}

export const SIGNUP_LIMIT = 500;
/** Before the first price check or saved page there is no such table, which is not an error. */
const noTable = (e: any): any[] => {
  if (e?.code === '42P01') return [];
  throw e;
};

/** The newest sign-ups with their watched products, and how many there are in all. */
export async function loadSignups(sql: any): Promise<{ signups: Signup[]; total: number }> {
  const subs = (await sql`
    SELECT email, region, source, country, subscribed_at, confirmed_at, confirm_sent_at, unsubscribed_at, wishlist_ids,
           count(*) OVER () AS total
    FROM shopli_newsletter
    ORDER BY subscribed_at DESC
    LIMIT ${SIGNUP_LIMIT}`) as Array<SubscriberRow & { total: unknown }>;
  const wanted = subs.flatMap((s) => itemIds(s).map((id) => ({ region: s.region, id })));
  const [watch, titles]: [WatchRowLite[], TitleRow[]] = await Promise.all([
    sql`
      SELECT email, region, product_id, baseline_price, last_price, last_checked_at, alerted_at, target_price
      FROM shopli_price_watch`.catch(noTable),
    wanted.length
      ? sql`
          SELECT DISTINCT c.region, c.product_id, c.body->>'title' AS title
          FROM unnest(${wanted.map((w) => w.region)}::text[], ${wanted.map((w) => w.id)}::text[]) AS w(region, id)
          JOIN product_copies c ON c.product_id = w.id AND c.region = w.region`.catch(noTable)
      : [],
  ]);
  return { signups: buildSignups(subs, watch, titles), total: Number(subs[0]?.total ?? 0) };
}
