import type { MallProduct } from './store';

/** Prices we recorded before a verdict on today's one means anything. */
const ENOUGH = 5;

function median(line: number[]): number {
  const s = [...line].sort((a, b) => a - b);
  return (s[Math.floor((s.length - 1) / 2)] + s[Math.floor(s.length / 2)]) / 2;
}

/** The one line that helps decide, made only of prices and orders Shopli recorded. */
export function verdict(d: MallProduct, money: (n: number) => string): string {
  const sold = `About ${d.day} sold a day lately`;
  if (d.tag === 'drop' && d.usual) return `${money(d.usual - d.price)} under its usual price. ${sold}.`;
  const sales = d.tag === 'trending' && d.surge ? `${sold}, ${d.surge} times its usual.` : `${sold}.`;
  if (!d.line || d.line.length < ENOUGH) return sales;
  const usual = Math.round(median(d.line) * 100) / 100;
  if (d.price > usual * 1.03)
    return `${sales} It is a little above its usual ${money(usual)}, so it could be worth waiting.`;
  return `${sales} The price is around its usual.`;
}

/** The label a product earned, for the sheet you read it on. */
export const label = (d: MallProduct) => ({ drop: 'Price drop', trending: 'Trending', best: 'Best seller' })[d.tag];

const NAMES = /^(Baseus|Xiaomi|Samsung|Korean|Christmas)/;
/** A product name in the middle of a sentence. */
export const low = (name: string) =>
  /^[A-Z][a-z]/.test(name) && !NAMES.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
