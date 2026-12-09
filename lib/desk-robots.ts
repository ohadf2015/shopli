/**
 * AI desk robot pages: a hub at /{region}/ai-desk-robots and one page per kind
 * of robot sold under that name. Each page lists live AliExpress listings of
 * its kind, matched on their English titles, and recommends one with the same
 * rule as the trend pages (lib/trend-pick.ts).
 *
 * This file is pure so the matching can be tested. The live lookups are in
 * lib/desk-robot-build.ts.
 */
import { QUALITY_MIN_RATE, QUALITY_MIN_VOLUME } from './quality';

export type DeskRobotKind = 'companions' | 'voice-chat' | 'kids';
export const DESK_ROBOT_KINDS: DeskRobotKind[] = ['companions', 'voice-chat', 'kids'];

/** Regions with copy: Hebrew for Israel, English for the rest. */
export const DESK_ROBOT_REGIONS = ['il', 'us', 'uk', 'eu'];
export const isDeskRobotRegion = (region: string) => DESK_ROBOT_REGIONS.includes(region);
export const isDeskRobotKind = (kind: string): kind is DeskRobotKind => (DESK_ROBOT_KINDS as string[]).includes(kind);

export const deskRobotPath = (region: string, kind?: DeskRobotKind) => `/${region}/ai-desk-robots${kind ? `/${kind}` : ''}`;

/** Listings shown on a kind page, the pick included. */
export const MAX_PER_KIND = 6;

interface KindRule {
  /** Searches, in English, that find the kind on AliExpress. */
  queries: string[];
  /** Every pattern must match the English title. */
  all: RegExp[];
  /** No pattern may match. */
  none: RegExp[];
  /** Extra test on the whole title. */
  also?: (title: string) => boolean;
}

/**
 * True when the title calls the thing a robot before it calls it a board or a
 * screen. Bare development boards stuff "AI voice chat robot" into the end of
 * their titles; listings of a robot name the robot first.
 */
export function namesRobotFirst(title: string): boolean {
  const robot = title.search(ROBOT);
  const part = title.search(/development board|dev board|\bdisplay\b|\bmodule\b/i);
  return robot >= 0 && (part < 0 || robot < part);
}

const ROBOT = /\brobot|\bbot\b|stackchan|eilik/i;

export const KIND_RULES: Record<DeskRobotKind, KindRule> = {
  companions: {
    queries: ['desk pet robot', 'ai desktop companion robot', 'eilik robot', 'emotional companion robot'],
    all: [ROBOT, /eilik|stackchan|stack-chan|desk(top)? ?(pet|companion)|companion robot|emotion|bean bun|pet robot|charm (ro)?bot/i],
    // Toy animals and spare parts are not desk companions.
    none: [/\b(dog|duck|bunny|rabbit|cat|dinosaur)\b/i, /development board|accessor|sticker|\bcase\b|\bcover\b|stand only/i, /stackchan (body|core)/i, /\bplush\b|\brc\b|remote control/i],
  },
  'voice-chat': {
    queries: ['ai voice chat robot', 'xiaozhi ai robot', 'deepseek ai voice robot'],
    all: [ROBOT, /voice chat|xiaozhi|deepseek|chatgpt|ai voice|voice (dialogue|assistant)/i],
    none: [/\bplush\b|\brc\b|remote control|walking|stunt/i],
    also: namesRobotFirst,
  },
  kids: {
    queries: ['ai robot toy kids', 'smart robot dog voice control', 'ai plush robot toy'],
    all: [/\brobot/i, /\btoys?\b|kids|children|plush|gift/i, /\bai\b|smart|voice|intelligent/i],
    none: [/esp32|development board|diy kit|\bmodule\b/i],
  },
};

export function matchesKind(kind: DeskRobotKind, title: string): boolean {
  const r = KIND_RULES[kind];
  return r.all.every((re) => re.test(title)) && !r.none.some((re) => re.test(title)) && (!r.also || r.also(title));
}

/**
 * Listings shown at all need a sales record. A listing the API returned with no
 * orders or rating is left out here, unlike the site-wide floor, because the
 * robots that copy a known name tend to be exactly those.
 */
export const MIN_RATE = QUALITY_MIN_RATE;
export const MIN_ORDERS = QUALITY_MIN_VOLUME;
export const hasSalesRecord = (p: { rating: number; volume: number }) => p.rating >= MIN_RATE && p.volume >= MIN_ORDERS;

/** The same listing is often posted twice by one shop. Keep the better selling copy. */
export function dedupeListings<T extends { id: string; title: string; volume: number }>(found: T[]): T[] {
  const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 48);
  const byKey = new Map<string, T>();
  const ids = new Set<string>();
  for (const p of [...found].sort((a, b) => b.volume - a.volume)) {
    if (ids.has(p.id) || byKey.has(key(p.title))) continue;
    ids.add(p.id);
    byKey.set(key(p.title), p);
  }
  return [...byKey.values()];
}

/** Candidates for a kind page, best selling first. */
export function chooseKindListings<T extends { id: string; title: string; volume: number; rating: number }>(
  kind: DeskRobotKind,
  found: T[],
  max = MAX_PER_KIND
): T[] {
  return dedupeListings(found.filter((p) => matchesKind(kind, p.title) && hasSalesRecord(p))).slice(0, max);
}

/** Price range of what a page lists, for its intro and FAQ. */
export function priceRange(listings: Array<{ price: number }>): { min: number; max: number } | null {
  const prices = listings.map((l) => l.price).filter((p) => p > 0);
  return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null;
}

/** A listing that a privacy report named, by its English title. */
export const REPORTED_PRIVACY = /eiliko/i;
