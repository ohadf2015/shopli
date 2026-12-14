import { foldWords, offTarget, type SearchDoc } from './search-text';

/**
 * Put listings that are the thing searched for ahead of best-selling accessories.
 * AliExpress sorts by sales, so "power bank" returns cables first and "hoodie"
 * returns dog hoodies and gear-shift hoodie covers. Equal matches keep the order
 * they came in; a listing is never dropped.
 */
export function rankByQuery<T extends SearchDoc>(products: T[], q: string): T[] {
  const words = foldWords(q);
  if (!words.length) return products;
  const phrase = words.join(' ');
  const scored = products.map((p, i) => {
    const t = foldWords(p.title);
    const title = t.join(' ');
    const hits = words.filter((w) => title.includes(w)).length;
    const at = title.indexOf(phrase);
    const off = offTarget(t, p.category, words, t.findIndex((w) => words.some((x) => w.includes(x))));
    const lead = at === -1 || off ? 0 : at < 20 ? 2 : 1;
    return { p, i, score: lead * 10 + Math.round((hits / words.length) * 9) - (off ? 5 : 0) };
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map((s) => s.p);
}
