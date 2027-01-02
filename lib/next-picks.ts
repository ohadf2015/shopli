import { createHash } from 'node:crypto';
import { isHumanHair, NEIGHBOUR_REGIONS } from './catalogue-seeds';
import { REPORTED_PRIVACY } from './desk-robots';
import type { RegionCode } from './regions';

/**
 * A product an assistant sent someone to in one country is opened about four times as often in another as
 * other pages with the same country and sales (63 of 763 against 16.5 expected, 18 to 31 December 2026).
 * In Israel it was 1 of 210, so Israel is left out.
 */
export const PICK_REGIONS: RegionCode[] = NEIGHBOUR_REGIONS.filter((r) => r !== 'il');
export const PICK_WINDOW_DAYS = 14;
export const PICKS_SHOWN = 40;
/** Every page gets the same number of days to be opened, so new and old groups compare fairly. */
export const OPEN_WITHIN_DAYS = 7;
export const RESULT_WINDOW_DAYS = 35;
/** Pages added per country and day, with as many left out to compare against. */
export const PICKS_PER_REGION = 20;
/** First day without new picks: five weeks from the first run. */
export const PICK_TRIAL_UNTIL = '2027-02-07';

/** Half the products are added and half left out, the same half in every country. */
export const isAdded = (id: string): boolean => createHash('sha256').update(`next-picks:${id}`).digest()[0] % 2 === 0;
/** Hair has its own test, so picks stay out of it. */
export const isPickable = (...titles: string[]): boolean => !titles.some((t) => isHumanHair(t) || REPORTED_PRIVACY.test(t));

export interface SeenElsewhere { id: string; region: string; title: string; imageUrl: string; days: string[] }
export interface NextPick { id: string; title: string; imageUrl: string; seenIn: string[]; days: number; lastOn: string }

/** One entry per product. Days with a visit are counted, not visits: one reload or script can add many visits in a day. */
export function rankPicks(rows: SeenElsewhere[], max = PICKS_SHOWN): { total: number; picks: NextPick[] } {
  const byId = new Map<string, Omit<NextPick, 'days' | 'lastOn'> & { on: Set<string> }>();
  for (const r of rows) {
    const p = byId.get(r.id) ?? { id: r.id, title: '', imageUrl: '', seenIn: [], on: new Set<string>() };
    p.seenIn.push(r.region);
    r.days.forEach((d) => p.on.add(d));
    p.title ||= r.title;
    p.imageUrl ||= r.imageUrl;
    byId.set(r.id, p);
  }
  const picks = [...byId.values()]
    .map(({ on, ...p }): NextPick => ({ ...p, days: on.size, lastOn: [...on].sort().pop()! }))
    .sort((a, b) => b.seenIn.length - a.seenIn.length || b.days - a.days || b.lastOn.localeCompare(a.lastOn) || a.id.localeCompare(b.id));
  return { total: picks.length, picks: picks.slice(0, max) };
}

export interface NextPicks {
  region: string;
  regions: string[];
  total: number;
  picks: NextPick[];
  trial: { until: string; added: number; leftOut: number };
  today: { day: string | null; items: Array<{ id: string; title: string; via: string }> };
  results: Array<{ group: string; pages: number; opened: number }>;
}

/** One row per product drawn for a country, added or left out, written the day it was drawn and never changed. */
export async function ensureTrialTable(sql: any): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS pick_trial (
      product_id TEXT NOT NULL,
      region     TEXT NOT NULL,
      added      BOOLEAN NOT NULL,
      drawn_on   DATE NOT NULL DEFAULT CURRENT_DATE,
      PRIMARY KEY (product_id, region)
    )`;
}

/** Products an assistant opened in other countries that have no page, no visit and no draw in this one. */
export async function seenElsewhere(sql: any, region: string): Promise<SeenElsewhere[]> {
  const rows: Array<Record<string, any>> = await sql`
      SELECT l.product_id, l.region, array_agg(DISTINCT l.landed_on::text) AS days,
             max(c.body->>'title') AS title, max(c.body->>'imageUrl') AS image_url
      FROM assistant_landings l
      LEFT JOIN product_copies c ON c.product_id = l.product_id AND c.region = l.region
      WHERE l.landed_on > CURRENT_DATE - ${PICK_WINDOW_DAYS}::int AND l.region <> ${region}
        AND NOT EXISTS (SELECT 1 FROM watched_products w WHERE w.product_id = l.product_id AND w.region = ${region})
        AND NOT EXISTS (SELECT 1 FROM product_copies h WHERE h.product_id = l.product_id AND h.region = ${region})
        AND NOT EXISTS (SELECT 1 FROM assistant_landings a WHERE a.product_id = l.product_id AND a.region = ${region})
        AND NOT EXISTS (SELECT 1 FROM pick_trial t WHERE t.product_id = l.product_id AND t.region = ${region})
      GROUP BY 1, 2`;
  return rows
    .map((r) => ({ id: String(r.product_id), region: r.region, title: r.title || '', imageUrl: r.image_url || '', days: r.days }))
    .filter((r) => isPickable(r.title));
}

export async function loadNextPicks(sql: any, region: RegionCode): Promise<NextPicks> {
  await ensureTrialTable(sql);
  const [seen, added, results, trial] = await Promise.all([
    seenElsewhere(sql, region),
    sql`
      SELECT w.product_id, w.via, w.added_on::text AS day, c.body->>'title' AS title
      FROM watched_products w LEFT JOIN product_copies c ON c.product_id = w.product_id AND c.region = w.region
      WHERE w.region = ${region} AND (w.via = 'neighbour' OR w.via LIKE 'seed%')
        AND w.added_on = (SELECT max(added_on) FROM watched_products WHERE region = ${region} AND (via = 'neighbour' OR via LIKE 'seed%'))
      ORDER BY w.via, w.product_id`,
    sql`
      SELECT w.via, count(*)::int AS pages, count(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM assistant_landings a WHERE a.product_id = w.product_id AND a.region = w.region
          AND a.landed_on >= w.added_on AND a.landed_on < w.added_on + ${OPEN_WITHIN_DAYS}::int))::int AS opened
      FROM watched_products w
      WHERE w.region = ${region} AND (w.via = 'neighbour' OR w.via LIKE 'seed%')
        AND w.added_on <= CURRENT_DATE - ${OPEN_WITHIN_DAYS}::int AND w.added_on > CURRENT_DATE - ${RESULT_WINDOW_DAYS}::int
      GROUP BY 1 ORDER BY 1`,
    sql`
      SELECT t.added, count(*)::int AS drawn,
        count(*) FILTER (WHERE t.drawn_on <= CURRENT_DATE - ${OPEN_WITHIN_DAYS}::int)::int AS pages,
        count(*) FILTER (WHERE t.drawn_on <= CURRENT_DATE - ${OPEN_WITHIN_DAYS}::int AND EXISTS (
          SELECT 1 FROM assistant_landings a WHERE a.product_id = t.product_id AND a.region = t.region
            AND a.landed_on >= t.drawn_on AND a.landed_on < t.drawn_on + ${OPEN_WITHIN_DAYS}::int))::int AS opened
      FROM pick_trial t WHERE t.region = ${region} GROUP BY 1 ORDER BY 1 DESC`,
  ]);
  const drawn = (on: boolean) => Number(trial.find((t: any) => t.added === on)?.drawn ?? 0);
  return {
    region,
    regions: PICK_REGIONS,
    ...rankPicks(seen.filter((p) => isAdded(p.id))),
    trial: { until: PICK_TRIAL_UNTIL, added: drawn(true), leftOut: drawn(false) },
    today: { day: added[0]?.day ?? null, items: added.map((r: any) => ({ id: String(r.product_id), title: r.title || '', via: r.via })) },
    results: [
      ...trial.filter((t: any) => t.pages > 0).map((t: any) => ({ ...t, via: t.added ? 'pick' : 'left-out' })),
      ...results,
    ].map((r: any) => ({ group: r.via, pages: Number(r.pages), opened: Number(r.opened) })),
  };
}
