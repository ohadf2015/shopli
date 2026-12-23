import { DAILY_CALLS } from './ali-limiter';
import { COPY_MAX_AGE_DAYS } from './product-copy';
import { WANTED, type WantedBy } from './wanted-prices';

export interface CallRow { method: string; source: string; bot: boolean; calls: number; refused: number }
export interface CallDay { day: string; calls: number; refused: number; rows: CallRow[] }
export interface CallsReport {
  readAt: string;
  budget: number;
  /** Today, then yesterday (UTC). */
  days: CallDay[];
  /** Products waiting for a price read, by who asked. */
  wanted: Record<WantedBy, number>;
  /** Saved product pages by the age of their price. */
  ages: { underDay: number; oneToThree: number; threeToSeven: number; older: number };
}

const DAY_MS = 24 * 3600_000;

export async function loadCallsReport(sql: any, now = Date.now()): Promise<CallsReport> {
  const days = [now, now - DAY_MS].map((t) => new Date(t).toISOString().slice(0, 10));
  const [calls, wanted, ages]: any[][] = await Promise.all([
    sql`
      SELECT day::text AS day, method, source, bot, calls, refused FROM ali_api_calls
      WHERE day = ANY(${days}::date[]) ORDER BY calls DESC, method, source, bot`,
    sql`
      SELECT w.rank, count(*)::int AS products FROM wanted_prices w
      JOIN product_copies c ON c.product_id = w.product_id AND c.region = w.region
      WHERE w.wanted_at > GREATEST(c.saved_at, c.priced_at) GROUP BY w.rank`,
    sql`
      SELECT count(*) FILTER (WHERE age < interval '1 day')::int AS under_day,
             count(*) FILTER (WHERE age >= interval '1 day' AND age < interval '3 days')::int AS one_to_three,
             count(*) FILTER (WHERE age >= interval '3 days' AND age < interval '7 days')::int AS three_to_seven,
             count(*) FILTER (WHERE age >= interval '7 days')::int AS older
      FROM (SELECT now() - GREATEST(saved_at, priced_at) AS age FROM product_copies
            WHERE saved_at > now() - make_interval(days => ${COPY_MAX_AGE_DAYS})) a`,
  ]);
  const waiting = (by: WantedBy) => Number(wanted.find((r) => Number(r.rank) === WANTED[by])?.products) || 0;
  const age = ages[0] ?? {};
  return {
    readAt: new Date(now).toISOString(),
    budget: DAILY_CALLS,
    days: days.map((day) => {
      const rows = calls.filter((r) => r.day === day)
        .map((r) => ({ method: r.method, source: r.source, bot: r.bot === true, calls: Number(r.calls), refused: Number(r.refused) }));
      return { day, calls: rows.reduce((n, r) => n + r.calls, 0), refused: rows.reduce((n, r) => n + r.refused, 0), rows };
    }),
    wanted: { click: waiting('click'), visitor: waiting('visitor'), crawler: waiting('crawler') },
    ages: { underDay: Number(age.under_day) || 0, oneToThree: Number(age.one_to_three) || 0, threeToSeven: Number(age.three_to_seven) || 0, older: Number(age.older) || 0 },
  };
}
