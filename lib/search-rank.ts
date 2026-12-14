/**
 * Put listings that are the thing searched for ahead of best-selling accessories.
 * AliExpress sorts by sales, so "power bank" returns cables first and "hoodie"
 * returns dog hoodies and gear-shift hoodie covers.
 */
function tokens(q: string): string[] {
  return q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 1);
}

const singular = (w: string) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const setOf = (words: string) => new Set(words.split(' ').map(singular));

const GARMENTS = setOf('hoodie sweatshirt sweater cardigan jacket coat vest shirt tshirt blouse dress skirt pants trousers jeans leggings shorts pajamas');
const WEARERS = setOf('men man women woman mens womens kids boys girls unisex');
const NOT_FOR_PEOPLE = setOf('dog cat pet puppy kitten doll');
const ACCESSORIES = setOf('cover case holder stand mount strap band sticker organizer hanger mold towel');
const CLOTHING = /cloth|apparel|shoes|kids|underwear|sleepwear/i;

/** The thing a query names: "hoodie" in "black hoodie for men". */
function headOf(words: string[]): string {
  const stop = words.findIndex((w, i) => i > 0 && (w === 'for' || w === 'with'));
  return (stop === -1 ? words : words.slice(0, stop)).map(singular).filter((w) => !WEARERS.has(w)).pop() || '';
}

function offTarget(title: string[], category: string | undefined, words: string[]): boolean {
  const head = headOf(words);
  const asked = new Set(words.map(singular));
  if (GARMENTS.has(head) && category && !CLOTHING.test(category) && !words.some((w) => NOT_FOR_PEOPLE.has(singular(w)))) return true;
  if (ACCESSORIES.has(head)) return false;
  const next = title[title.findIndex((t) => singular(t) === head) + 1];
  return title.some((t) => singular(t) === head) && !!next && ACCESSORIES.has(singular(next)) && !asked.has(singular(next));
}

export function rankByQuery<T extends { title: string; category?: string }>(products: T[], q: string): T[] {
  const words = tokens(q);
  if (!words.length) return products;
  const phrase = words.join(' ');
  const scored = products.map((p, i) => {
    const t = tokens(p.title);
    const title = t.join(' ');
    const hits = words.filter((w) => title.includes(w)).length;
    const at = title.indexOf(phrase);
    const lead = at === -1 || offTarget(t, p.category, words) ? 0 : at < 20 ? 2 : 1;
    return { p, i, score: lead * 10 + Math.round((hits / words.length) * 9) };
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map((s) => s.p);
}
