/**
 * Product types that are only starting to show up: proposed by a research run on
 * the owner's Mac (desk/early.mjs), kept only when AliExpress sells them and few
 * people have bought them yet, then measured every day. A model proposes and
 * describes; every number, and whether a find is rising, comes from the readings
 * here. Pure, so the rules can be tested; the database side is lib/early-store.ts.
 */
import { medianDailyRate, type DayVolume } from './daily-rate';
import { OTHER_SHOPS } from './trend-article';
import { localNameOk } from './trend-page';
import { topicOf } from './trend-radar';
import { looksLikeProduct } from './trending-now';

export const EARLY_LANGS = ['en', 'he', 'fr', 'de', 'es', 'it'] as const;
export type EarlyLang = (typeof EARLY_LANGS)[number];
export type EarlyText = Record<EarlyLang, string>;

export interface EarlySource { url: string; site: string; date: string | null }
export interface Clip { url: string; title: string; views: number; uploaded: string }
export interface EarlyReading {
  day: string;
  /** Clips naming the product posted in the 7 days before the reading, and their views so far. */
  clips: number;
  clipViews: number;
  /** Units sold a day across the watched listings by our own daily counts; null until there are enough. */
  perDay: number | null;
  perDayUsual: number | null;
  /** Google searches now against the weeks before, the best of the countries scanned. */
  search: number | null;
}
export interface EarlyListing { id: string; title: string; price: number; currency: string; imageUrl: string; volume: number }
export interface EarlyFind {
  term: string;
  names: EarlyText;
  what: EarlyText;
  sources: EarlySource[];
  topClip: Clip | null;
  listings: Record<string, EarlyListing[]>;
  readings: EarlyReading[];
  foundOn: string;
  updatedOn: string;
}

export type EarlyStage = 'hit' | 'rising' | 'new' | 'watching' | 'faded';

/** Past this many lifetime orders across its best listings, a product is already known, not early. */
export const MAX_ORDERS_AT_FIND = 10000;
export const MIN_SOURCES = 2;
export const KEEP_READINGS = 120;
const MIN_CLIPS = 3;
const MIN_CLIP_VIEWS = 5000;
const DAY_MS = 86400000;

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

const DEVICES = new Set('apple iphone ipad macbook airpods samsung galaxy google pixel xiaomi redmi huawei sony playstation ps5 xbox nintendo switch dyson pro max mini ultra plus air note fold flip'.split(' '));
/** "iphone pro" names a phone, not something a marketplace listing can be compared on; "iphone case" is fine. */
export const deviceOnly = (term: string) => term.toLowerCase().split(/\s+/).every((w) => DEVICES.has(w) || /^\d+$/.test(w));

const CLAIMS = /guarantee|miracle|medical|cure|garanti|garantiz|מובטח|מרפא|\bsafer\b|\brisks?\b|\brisques?\b|risik|\briesgo|\brischi|plus sûr|sicherer|más segur|più sicur|explo[sd]|esplo[sd]|סיכון|בטוחה? יותר|בטיחות|שריפה|התפוצצות/i;

/** Why a proposed find is turned down on its words alone. Empty means it passes. */
export function proposalProblems(p: { term: string; names: Partial<EarlyText>; what: Partial<EarlyText>; sources: EarlySource[] }): string[] {
  const out: string[] = [];
  const term = p.term || '';
  if (!looksLikeProduct(term, new Set()) || term.split(/\s+/).length < 2 || /[^a-z0-9 -]/.test(term)) out.push('term: not two to four plain English words');
  if (deviceOnly(term)) out.push('term: names a device, not a product type');
  if (OTHER_SHOPS.test(term)) out.push('term: names a shop');
  if (new Set((p.sources || []).map((s) => s.site)).size < MIN_SOURCES) out.push(`sources: fewer than ${MIN_SOURCES} sites that load and name it`);
  for (const lang of EARLY_LANGS) {
    const name = p.names?.[lang] || '';
    const what = p.what?.[lang] || '';
    if (!localNameOk(name, lang)) out.push(`name.${lang}: not a plain product name in the language`);
    if (what.length < 40 || what.length > 240) out.push(`what.${lang}: ${what.length} characters, needs 40 to 240`);
    if (/\d/.test(what)) out.push(`what.${lang}: carries a number; numbers come from our readings`);
    if (OTHER_SHOPS.test(what) || CLAIMS.test(what) || /https?:|→|·|!/.test(what)) out.push(`what.${lang}: names a shop, or uses a claim, a link or an exclamation mark`);
    if (lang === 'he' ? !/[א-ת]/.test(what) : /[א-ת]/.test(what)) out.push(`what.${lang}: wrong script`);
  }
  return out;
}

/** This week's clips that name the product in their title, and the most watched of them. */
export function clipReading(term: string, clips: Clip[], today: string): { clips: number; clipViews: number; top: Clip | null } {
  const seen = new Map<string, Clip>();
  for (const c of clips) {
    const age = daysBetween(c.uploaded, today);
    if (age >= 0 && age <= 7 && c.views >= 0 && topicOf(c.title, [term]) === term) seen.set(c.url, c);
  }
  const week = [...seen.values()].sort((a, b) => b.views - a.views);
  return { clips: week.length, clipViews: week.reduce((n, c) => n + c.views, 0), top: week[0] ?? null };
}

/** Units a day across the listings: over the last few changes, and over everything before them. */
export function salesReading(perListing: DayVolume[][]): { perDay: number | null; perDayUsual: number | null } {
  let now = 0, usual = 0, n = 0, u = 0;
  for (const readings of perListing) {
    const sorted = [...readings].sort((a, b) => a.day.localeCompare(b.day));
    const recent = medianDailyRate(sorted.slice(-4));
    const before = medianDailyRate(sorted.slice(0, -3));
    if (recent != null) { now += recent; n++; }
    if (before != null) { usual += before; u++; }
  }
  return { perDay: n ? Math.round(now * 10) / 10 : null, perDayUsual: u === n && u ? Math.round(usual * 10) / 10 : null };
}

export interface Signals { clips: boolean | null; orders: boolean | null; search: boolean | null }

/**
 * Which signals are up in the newest reading. Null means there is nothing to compare with yet.
 * Clips are compared with our own reading of a week or so ago, never with older clips in the same
 * reading: every clip gathers most of its views in its first days, so that comparison always says "up".
 */
export function signalsOf(readings: EarlyReading[]): Signals {
  const last = readings[readings.length - 1];
  if (!last) return { clips: null, orders: null, search: null };
  const base = [...readings].reverse().find((r) => { const d = daysBetween(r.day, last.day); return d >= 7 && d <= 12; });
  return {
    clips: base ? last.clips >= MIN_CLIPS && last.clipViews >= MIN_CLIP_VIEWS && last.clipViews >= 1.5 * base.clipViews : null,
    orders: last.perDay == null || last.perDayUsual == null ? null : last.perDay >= 5 && last.perDay >= 1.3 * last.perDayUsual,
    search: last.search == null ? null : last.search >= 1.5,
  };
}

export function stageOf(f: Pick<EarlyFind, 'readings' | 'foundOn'>): EarlyStage {
  const last = f.readings[f.readings.length - 1];
  if (!last) return 'new';
  const first = f.readings.find((r) => r.perDay != null)?.perDay;
  if (last.perDay != null && first != null && last.perDay >= 30 && last.perDay >= 3 * first) return 'hit';
  const s = signalsOf(f.readings);
  const up = [s.clips, s.orders, s.search].filter(Boolean).length;
  if (up >= 2) return 'rising';
  const age = daysBetween(f.foundOn, last.day);
  if (age < 7) return 'new';
  if (!up && age >= 21 && last.clipViews <= f.readings[0].clipViews / 2) return 'faded';
  return 'watching';
}

/** Adds today's reading, replacing one already taken today. */
export function withReading(readings: EarlyReading[], r: EarlyReading): EarlyReading[] {
  return [...readings.filter((x) => x.day !== r.day), r].sort((a, b) => a.day.localeCompare(b.day)).slice(-KEEP_READINGS);
}

const ORDER: EarlyStage[] = ['rising', 'new', 'watching', 'hit', 'faded'];
export const byStage = <T extends { stage: EarlyStage; clipViews: number }>(a: T, b: T) => ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage) || b.clipViews - a.clipViews;
