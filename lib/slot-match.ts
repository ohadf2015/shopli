/**
 * Which search results may fill a mood board slot.
 *
 * A slot's search words pull in whatever sells best near them: "nori seaweed
 * sheets" returned sushi molds and a nori punch, "pirate dreadlock wig"
 * returned a pirate hat. A slot now names what its products must be called
 * (`match`, and `also` where a word alone is too loose) and what they must not (`not`), checked against the English
 * listing title, and a product shown in one slot is not shown again in a
 * later one. A slot with no match shows nothing rather than the wrong thing.
 *
 * On top of the words, a slot names the AliExpress departments (first-level
 * categories) its products may come from (`cats`), so a camping fan that
 * calls itself a power bank stays out of the power bank slot. Departments are
 * broad, so this only catches listings filed somewhere else entirely.
 */

export interface SlotRule {
  /** The title must contain one of these at the start of a word. */
  match: string[];
  /** The title must also contain one of these, e.g. the character a costume piece is for. */
  also?: string[];
  /** The title must contain none of these at the start of a word. */
  not?: string[];
  /** AliExpress first-level categories the product may come from, matched at the start of a word. */
  cats?: string[];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A digit counts as a boundary too, so "mah" matches "20000mAh".
const patterns = new WeakMap<string[], RegExp>();

function hasWordStart(title: string, needles: string[]): boolean {
  let re = patterns.get(needles);
  if (!re) patterns.set(needles, (re = new RegExp(`(?:^|[^a-z])(?:${needles.map((n) => escape(n.toLowerCase())).join('|')})`)));
  return re.test(title);
}

export function slotMatches(title: string | undefined, rule: SlotRule): boolean {
  const t = (title || '').toLowerCase();
  if (!rule.match.length || !hasWordStart(t, rule.match)) return false;
  if (rule.also?.length && !hasWordStart(t, rule.also)) return false;
  return !(rule.not?.length && hasWordStart(t, rule.not));
}

/** A product with no category is let through: the check only removes what it can see. */
export function inCategory(category: string | undefined, cats: string[] | undefined): boolean {
  if (!cats?.length || !category) return true;
  return hasWordStart(category.toLowerCase(), cats);
}

/**
 * Keep the candidates from a fitting department. If none is left, keep them
 * all: a department list that misses how AliExpress files a product should
 * not empty a slot the words already filled correctly.
 */
export function keepFitting<T extends { category?: string }>(list: T[], cats: string[] | undefined): T[] {
  const fit = list.filter((p) => inCategory(p.category, cats));
  return fit.length ? fit : list;
}

/**
 * Fill each slot, in board order, with up to `limit` of its own candidates,
 * skipping any product an earlier slot already shows.
 */
export function pickDistinct<T extends { id: string }>(candidates: T[][], limit: number): T[][] {
  const used = new Set<string>();
  return candidates.map((list) => {
    const out: T[] = [];
    for (const p of list) {
      if (out.length >= limit) break;
      if (!p?.id || used.has(p.id)) continue;
      used.add(p.id);
      out.push(p);
    }
    return out;
  });
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Drop listings priced far above the rest of the board. A slot's words can
 * pull in a factory machine that names the ingredient ("fryer for seaweed or
 * nori sheets processing", €4,355 on a board of €5 tools), and one such
 * listing turns the board's "the set costs" line into nonsense.
 *
 * A listing goes when it costs more than `slotFactor` times its own slot's
 * median, or, in a slot too small to have a median worth trusting, more than
 * `boardFactor` times the median of every candidate on the board. The board
 * factor is wide so a real centrepiece (a €200 rack among €5 accessories)
 * stays.
 */
export function dropPriceOutliers<T extends { price?: number | null }>(
  candidates: T[][],
  slotFactor = 10,
  boardFactor = 50,
): T[][] {
  const priced = (l: T[]) => l.map((p) => Number(p?.price)).filter((n) => Number.isFinite(n) && n > 0);
  const all = priced(candidates.flat());
  if (all.length < 3) return candidates;
  const boardMedian = median(all);
  return candidates.map((list) => {
    const own = priced(list);
    const cap = own.length >= 3 ? median(own) * slotFactor : boardMedian * boardFactor;
    return list.filter((p) => {
      const n = Number(p?.price);
      return !Number.isFinite(n) || n <= 0 || n <= cap;
    });
  });
}
