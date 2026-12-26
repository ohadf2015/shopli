import { passesFeaturedGate } from './quality';

/** Lower-case words without accents, niqqud or apostrophes: "Handwärmer" and "handwarmer" read the same. */
export function foldWords(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/\p{M}|['’׳״"]/gu, '')
    .replace(/בלוטו?ת(?=$|[^א-ת])/g, 'בלוטוס')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1 || /\p{N}/u.test(w));
}

const STOP = new Set(
  foldWords(`for with and the of in to by from fur mit und der die das zum pour avec et de du des la le les une un para con y el los las per e di il lo da
    для с и в на от את של עם או גם`)
);

/** Words that say how a thing is sold, not what it is. */
const FILLER = new Set(foldWords('set pack pcs kit new best cheap good סט חבילה חדש זול טוב'));

/** A word without its plural or gender ending, so "gloves", "перчатки" and "כפפות" find "glove", "перчатка" and "כפפה". */
export function stem(w: string): string {
  if (/^[א-ת]+$/.test(w)) return w.length > 4 ? w.replace(/(ות|ים)$/, '') : w.length > 3 ? w.replace(/ה$/, '') : w;
  if (/^[а-я]+$/.test(w)) return w.length > 4 ? w.replace(/[аеиоуыьюя]{1,2}$/, '') : w;
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(ch|sh|ss|x)es$/.test(w)) return w.slice(0, -2);
  return w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
}

const setOf = (text: string) => new Set(foldWords(text).map(stem));

const GARMENTS = setOf('hoodie sweatshirt sweater cardigan jacket coat vest shirt tshirt blouse dress skirt pants trousers jeans leggings shorts pajamas');
const WEARERS = setOf(`men man women woman mens womens kids boys girls unisex herren damen kinder homme femme enfant hombre mujer uomo donna bambini
  мужчин женщин детей мужские женские גברים נשים ילדים`);
const NOT_FOR_PEOPLE = setOf('dog cat pet puppy kitten doll');
const ACCESSORIES = setOf('cover case holder stand mount strap band sticker organizer hanger mold towel liner filter pouch sleeve replacement hulle tasche halterung stander');
/** Languages that name the accessory first: "housse de casque", "чехол наушников", "כיסוי אוזניות". */
const ACCESSORIES_FIRST = setOf(`housse etui coque support funda estuche soporte correa custodia supporto cover cinturino
  чехол держатель подставка ремешок крышка кабель כיסוי נרתיק מחזיק מעמד רצועה מדבקה כבל cable cabo cavo kabel`);
const FOR = new Set(foldWords('for fur pour para per для עבור'));
const CLOTHING = /cloth|apparel|shoes|kids|underwear|sleepwear/i;

/** The thing a query names: "hoodie" in "black hoodie for men". */
function headOf(words: string[]): string {
  const stop = words.findIndex((w, i) => i > 0 && (FOR.has(w) || w === 'with'));
  return (stop === -1 ? words : words.slice(0, stop)).map(stem).filter((w) => !WEARERS.has(w)).pop() || '';
}

/**
 * True when a listing is something that goes with the thing searched for: a case, a cable, a dog's
 * hoodie. `at` and `end` are the places in the title where the first and the last word of the search
 * matched, -1 when they did not; they stand in for a misspelled word the title does not hold.
 */
export function offTarget(title: string[], category: string | undefined, words: string[], at: number, end = -1): boolean {
  const asked = new Set(words.map(stem));
  const head = headOf(words);
  if (GARMENTS.has(head) && category && !CLOTHING.test(category) && ![...asked].some((w) => NOT_FOR_PEOPLE.has(w))) return true;
  const other = (w: string | undefined, set: Set<string>) => !!w && set.has(stem(w)) && !asked.has(stem(w));
  if (at > 0) {
    if (title.slice(0, at).some((w, i) => i > 0 && FOR.has(w) && !WEARERS.has(stem(title[i + 1])))) return true;
    if (/^ל[א-ת]/.test(title[at]) && other(title[0], ACCESSORIES_FIRST)) return true;
    if (other(title[at - 1], ACCESSORIES_FIRST)) return true;
  }
  if (ACCESSORIES.has(head)) return false;
  const named = title.findIndex((t) => stem(t) === head);
  const i = named >= 0 ? named : end;
  return i >= 0 && other(title[i + 1], ACCESSORIES);
}

/** A title cut into the words a search matched and the text between them, for bolding the matches. */
export function matchParts(title: string, q: string): Array<{ text: string; hit: boolean }> {
  const asked = queryWords(q).map(stem);
  const out: Array<{ text: string; hit: boolean }> = [];
  for (const text of title.split(/([\p{L}\p{M}\p{N}]+)/u)) {
    if (!text) continue;
    const word = foldWords(text)[0];
    const hit = !!word && asked.some((a) => stem(word) === a || (a.length > 1 && word.startsWith(a)));
    const last = out[out.length - 1];
    if (last && last.hit === hit) last.text += text;
    else out.push({ text, hit });
  }
  return out;
}

export interface SearchDoc {
  title: string;
  /** Other text that finds the document: its untranslated title, its English title, its keywords. */
  also?: string;
  category?: string;
  rating?: number;
  volume?: number;
}

type Hit = [doc: number, pos: number];
const ALSO = 1000;

export interface SearchIndex<T extends SearchDoc = SearchDoc> {
  docs: T[];
  titles: string[][];
  words: Map<string, Hit[]>;
  /** Neighbouring title words written as one: "air fryer" is also found as "airfryer". */
  joined: Map<string, Hit[]>;
  stems: Map<string, string[]>;
  byLetter: Map<string, string[]>;
  joinedByLetter: Map<string, string[]>;
}

const push = <V>(m: Map<string, V[]>, k: string, v: V) => {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
};

export function buildIndex<T extends SearchDoc>(docs: T[]): SearchIndex<T> {
  const ix: SearchIndex<T> = { docs, titles: [], words: new Map(), joined: new Map(), stems: new Map(), byLetter: new Map(), joinedByLetter: new Map() };
  docs.forEach((d, doc) => {
    const title = foldWords(d.title);
    ix.titles.push(title);
    const seen = new Set<string>();
    const add = (w: string, pos: number) => {
      if (seen.has(w)) return;
      seen.add(w);
      push(ix.words, w, [doc, pos]);
    };
    title.forEach(add);
    const also = foldWords(d.also || '');
    also.forEach((w) => add(w, ALSO));
    for (const [list, at] of [[title, 0], [also, ALSO]] as const) {
      for (let i = 1; i < list.length; i++) push(ix.joined, list[i - 1] + list[i], [doc, at || i - 1]);
    }
  });
  for (const w of ix.words.keys()) {
    push(ix.byLetter, w[0], w);
    push(ix.stems, stem(w), w);
  }
  for (const w of ix.joined.keys()) if (!ix.words.has(w)) push(ix.joinedByLetter, w[0], w);
  return ix;
}

/** Typing slips allowed in a word: none in a short one, where one letter makes another word. */
const slips = (w: string) => (/\d/.test(w) || w.length < 4 ? 0 : w.length < 8 ? 1 : 2);

/**
 * Edits between two words, counting swapped neighbours as one. With `open`, the query word may be
 * half typed, so the end of `b` is free. Returns max + 1 as soon as the limit is passed.
 */
export function editDistance(a: string, b: string, max: number, open = false): number {
  if (a.length - b.length > max || (!open && b.length - a.length > max)) return max + 1;
  const end = Math.min(b.length, a.length + max);
  let before: number[] = [];
  let prev = Array.from({ length: end + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= end; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row.push(d);
      if (d < low) low = d;
    }
    if (low > max) return max + 1;
    before = prev;
    prev = row;
  }
  return open ? Math.min(...prev) : prev[b.length] ?? max + 1;
}

const EXACT = 1;
const STEM = 0.95;
const STARTS = 0.9;
const INSIDE = 0.7;

/** The indexed words a typed word can mean, each with how sure that is (0 to 1). */
function meanings(ix: SearchIndex, q: string, last: boolean): Map<string, number> {
  const out = new Map<string, number>();
  const add = (w: string, sure: number) => {
    if (sure > (out.get(w) ?? 0)) out.set(w, sure);
  };
  if (ix.words.has(q)) add(q, EXACT);
  if (ix.joined.has(q)) add(q, STEM);
  const root = stem(q);
  for (const w of ix.stems.get(root) || []) add(w, STEM);
  if (last || q.length > 3) {
    for (const w of ix.byLetter.get(q[0]) || []) if (w.startsWith(q)) add(w, last ? STARTS : STARTS - 0.1);
  }
  if (last && q.length > 4) for (const w of ix.joinedByLetter.get(q[0]) || []) if (w.startsWith(q)) add(w, STARTS - 0.1);
  if (root.length > 3 || (root.length > 2 && /[א-ת]/.test(root))) {
    for (const w of ix.words.keys()) if (w.length > root.length && w.includes(root)) add(w, INSIDE);
  }
  if ([...out.values()].some((s) => s >= STARTS - 0.1)) return out;

  const max = slips(q);
  if (!max) return out;
  // Hebrew glues "the", "to" and "in" to the front of a word, so only there may the first letter differ.
  const near = /[א-ת]/.test(q) ? ix.words.keys() : ix.byLetter.get(q[0]) || [];
  const compare = (w: string) => {
    const whole = editDistance(q, w, max);
    const d = last ? Math.min(whole, editDistance(q, w, max, true) + 0.4) : whole;
    if (d <= max) add(w, 0.8 - d * 0.1);
  };
  for (const w of near) if (w.length > 2) compare(w);
  if (q.length > 5) for (const w of ix.joinedByLetter.get(q[0]) || []) compare(w);
  return out;
}

/** The words of a search that have to match; "for" and "with" only when nothing else was typed. */
export function queryWords(q: string): string[] {
  const all = foldWords(q).slice(0, 8);
  const kept = all.filter((w) => !STOP.has(w));
  return [...new Set(kept.length ? kept : all)];
}

/** In these languages the thing itself comes last: "desk robot", "Handwärmer USB" aside. Elsewhere it comes first. */
const THING_LAST = new Set(['en', 'de', 'ru']);

/**
 * The same search with one describing word less, for when nothing matches all of it: what follows "for" or
 * "with" goes first, then the word farthest from the thing itself. '' when there is nothing left to drop.
 */
export function shorterQuery(q: string, lang: string): string {
  const words = foldWords(q).slice(0, 8);
  const tail = words.findIndex((w, i) => i > 0 && (FOR.has(w) || w === 'with'));
  if (tail > 0) return words.slice(0, tail).join(' ');
  const core = words.filter((w) => !FILLER.has(w) && !STOP.has(w));
  if (core.length < 2) return '';
  if (core.length < words.length) return core.join(' ');
  return (THING_LAST.has(lang) ? core.slice(1) : core.slice(0, -1)).join(' ');
}

export interface Match<T> {
  doc: T;
  score: number;
}

/**
 * Documents that hold every word of the search, best first: closest wording, then the thing itself
 * ahead of its accessories, then better-rated and more-ordered ones. With `loose`, a search that finds
 * nothing is tried without words like "set", then, with three or more left, may miss one of them.
 */
export function searchIndex<T extends SearchDoc>(ix: SearchIndex<T>, q: string, { limit = 20, loose = false } = {}): Match<T>[] {
  const words = queryWords(q);
  if (words.join('').length < 2) return [];
  const known = new Map<string, Map<string, number>>();
  const best = new Map<number, number>();

  const run = (parts: string[], missable: number, discount: number) => {
    const found = new Map<number, Array<[sure: number, pos: number] | undefined>>();
    parts.forEach((w, n) => {
      const last = n === parts.length - 1;
      const key = `${w}|${last}`;
      if (!known.has(key)) known.set(key, meanings(ix, w, last));
      for (const [word, sure] of known.get(key)!) {
        for (const hits of [ix.words.get(word), ix.joined.get(word)]) {
          for (const [doc, pos] of hits || []) {
            let row = found.get(doc);
            if (!row) found.set(doc, (row = []));
            const s = pos === ALSO ? sure - 0.1 : sure;
            if (!row[n] || s > row[n]![0]) row[n] = [s, pos];
          }
        }
      }
    });
    for (const [doc, row] of found) {
      const got = row.filter(Boolean) as Array<[number, number]>;
      if (got.length < parts.length - missable) continue;
      const sure = got.reduce((n, g) => n + g[0], 0) / parts.length - discount;
      const pos = got.map((g) => g[1]);
      const phrase = got.length > 1 && pos.every((p, i) => p !== ALSO && (!i || p === pos[i - 1] + 1));
      const first = Math.min(...pos);
      const score = Math.round(sure * 20) + (phrase ? 3 : 0) + (first < 4 ? 2 : 0) - (offTarget(ix.titles[doc], ix.docs[doc].category, words, first === ALSO ? -1 : first, pos[pos.length - 1]) ? 12 : 0);
      if (score > (best.get(doc) ?? -Infinity)) best.set(doc, score);
    }
  };

  run(words, 0, 0);
  for (let i = 1; i < words.length; i++) run([...words.slice(0, i - 1), words[i - 1] + words[i], ...words.slice(i + 1)], 0, 0.03);
  const core = words.filter((w) => !FILLER.has(w));
  if (!best.size && loose && core.length && core.length < words.length) run(core, 0, 0.03);
  if (!best.size && loose && core.length > 2) run(core, 1, 0);

  return [...best]
    .map(([doc, score]) => ({ doc: ix.docs[doc], score }))
    .sort((a, b) => b.score - a.score || bySales(a.doc, b.doc))
    .slice(0, limit);
}

/** Well-rated products with many orders first, then by orders. */
export const bySales = (a: SearchDoc, b: SearchDoc) =>
  Number(passesFeaturedGate(b)) - Number(passesFeaturedGate(a)) || (b.volume || 0) - (a.volume || 0);
