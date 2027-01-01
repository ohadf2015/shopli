import { NEIGHBOUR_REGIONS } from './catalogue-seeds';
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
  today: { day: string | null; items: Array<{ id: string; title: string; via: string }> };
  results: Array<{ group: string; pages: number; opened: number }>;
}

export async function loadNextPicks(sql: any, region: RegionCode): Promise<NextPicks> {
  const [seen, added, results] = await Promise.all([
    sql`
      SELECT l.product_id, l.region, array_agg(DISTINCT l.landed_on::text) AS days,
             max(c.body->>'title') AS title, max(c.body->>'imageUrl') AS image_url
      FROM assistant_landings l
      LEFT JOIN product_copies c ON c.product_id = l.product_id AND c.region = l.region
      WHERE l.landed_on > CURRENT_DATE - ${PICK_WINDOW_DAYS}::int AND l.region <> ${region}
        AND NOT EXISTS (SELECT 1 FROM watched_products w WHERE w.product_id = l.product_id AND w.region = ${region})
        AND NOT EXISTS (SELECT 1 FROM product_copies h WHERE h.product_id = l.product_id AND h.region = ${region})
        AND NOT EXISTS (SELECT 1 FROM assistant_landings a WHERE a.product_id = l.product_id AND a.region = ${region})
      GROUP BY 1, 2`,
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
  ]);
  return {
    region,
    regions: PICK_REGIONS,
    ...rankPicks(
      seen.map((r: any) => ({ id: String(r.product_id), region: r.region, title: r.title || '', imageUrl: r.image_url || '', days: r.days }))
    ),
    today: { day: added[0]?.day ?? null, items: added.map((r: any) => ({ id: String(r.product_id), title: r.title || '', via: r.via })) },
    results: results.map((r: any) => ({ group: r.via, pages: Number(r.pages), opened: Number(r.opened) })),
  };
}
