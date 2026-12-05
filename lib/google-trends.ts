const BASE = 'https://trends.google.com/trends/api';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

export interface TrendReading { keyword: string; level: number; growth: number }

/** Google answers JSON behind a `)]}'` guard line. */
export const parseGuarded = (text: string) => JSON.parse(text.slice(text.indexOf('\n') + 1));

/** Interest of each keyword against the anchor over `today 3-m`, and the last two days against everything before the last four. */
export function readSeries(points: Array<{ value: number[] }>, keywords: string[], anchor: string): TrendReading[] {
  const col = (i: number) => points.map((p) => p.value[i] ?? 0);
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const anchorMean = mean(col(keywords.length)) || 1;
  return keywords.map((keyword, i) => {
    const s = col(i);
    return {
      keyword,
      level: Math.round((mean(s.slice(-4)) / anchorMean) * 1000) / 1000,
      growth: Math.round(((mean(s.slice(-2)) + 1) / (mean(s.slice(0, -4)) + 1)) * 100) / 100,
    };
  });
}

export async function cookie(geo: string): Promise<string> {
  const r = await fetch(`https://trends.google.com/trends/?geo=${geo}`, { headers: { 'user-agent': UA }, redirect: 'manual' });
  const set: string[] = (r.headers as any).getSetCookie?.() ?? [];
  return set.map((c) => c.split(';')[0]).join('; ');
}

/** One request for up to 4 keywords plus the anchor; throws on 429 so the caller can pause. */
export async function fetchTrends(keywords: string[], geo: string, anchor = 'headphones', hl = 'en-US', jar?: string): Promise<TrendReading[]> {
  const headers = { 'user-agent': UA, cookie: jar ?? (await cookie(geo)) };
  const items = [...keywords, anchor].map((keyword) => ({ keyword, geo, time: 'today 3-m' }));
  const q = new URLSearchParams({ hl, tz: '0', req: JSON.stringify({ comparisonItem: items, category: 0, property: '' }) });
  const ex = await fetch(`${BASE}/explore?${q}`, { headers });
  if (!ex.ok) throw new Error(`explore ${ex.status}`);
  const widget = parseGuarded(await ex.text()).widgets.find((w: any) => w.id === 'TIMESERIES');
  if (!widget) throw new Error('no timeseries widget');
  const m = new URLSearchParams({ hl, tz: '0', req: JSON.stringify(widget.request), token: widget.token });
  const ml = await fetch(`${BASE}/widgetdata/multiline?${m}`, { headers });
  if (!ml.ok) throw new Error(`multiline ${ml.status}`);
  return readSeries(parseGuarded(await ml.text()).default.timelineData, keywords, anchor);
}

export interface RisingQuery { query: string; /** Percent rise, or Infinity for "Breakout". */ rise: number }

/** The "rising" list of a related-queries widget: new searches growing fastest under a broad term. */
export function readRising(data: any): RisingQuery[] {
  const lists: any[] = data?.default?.rankedList ?? [];
  const rising = lists[1]?.rankedKeyword ?? [];
  return rising
    .map((k: any) => ({
      query: String(k?.query ?? '').trim().toLowerCase(),
      rise: /breakout/i.test(String(k?.formattedValue ?? '')) ? Infinity : Number(k?.value) || 0,
    }))
    .filter((k: RisingQuery) => k.query);
}

/** Searches rising fastest under `term` over the last 7 days: how a new trend shows up before anyone names it. */
export async function fetchRisingQueries(term: string, geo: string, hl = 'en-US', jar?: string): Promise<RisingQuery[]> {
  const headers = { 'user-agent': UA, cookie: jar ?? (await cookie(geo)) };
  const q = new URLSearchParams({ hl, tz: '0', req: JSON.stringify({ comparisonItem: [{ keyword: term, geo, time: 'now 7-d' }], category: 0, property: '' }) });
  const ex = await fetch(`${BASE}/explore?${q}`, { headers });
  if (!ex.ok) throw new Error(`explore ${ex.status}`);
  const widget = parseGuarded(await ex.text()).widgets.find((w: any) => w.id === 'RELATED_QUERIES');
  if (!widget) return [];
  const r = new URLSearchParams({ hl, tz: '0', req: JSON.stringify(widget.request), token: widget.token });
  const rel = await fetch(`${BASE}/widgetdata/relatedsearches?${r}`, { headers });
  if (!rel.ok) throw new Error(`relatedsearches ${rel.status}`);
  return readRising(parseGuarded(await rel.text()));
}
