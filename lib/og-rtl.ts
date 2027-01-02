const LTR_RUN = /[\p{Script=Latin}\p{N}](?:[\p{Script=Latin}\p{N}\s.,:/%+&'’°-]*[\p{Script=Latin}\p{N}%+])?/gu;
const MIRROR: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[' };
const reversed = (s: string) => [...s].reverse().map((ch) => MIRROR[ch] ?? ch).join('');

/** One Hebrew line in the order its letters are drawn from left to right, with Latin words and numbers left readable. */
export function visualOrder(line: string): string {
  const parts: string[] = [];
  let at = 0;
  for (const m of line.matchAll(LTR_RUN)) {
    parts.push(reversed(line.slice(at, m.index)), m[0]);
    at = m.index! + m[0].length;
  }
  parts.push(reversed(line.slice(at)));
  return parts.reverse().join('');
}

/** The share-card renderer draws every script from left to right, so Hebrew is wrapped here and each line handed over in drawing order. */
export function hebrewLines(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.map(visualOrder);
}

/** The card renderer cannot draw these symbols, so write them with characters it has. */
export function ogReadable(text: string, rtl: boolean): string {
  const currency = rtl ? 'שקל' : 'NIS';
  return text
    .replace(/℃/g, '°C')
    .replace(/℉/g, '°F')
    .replace(/₪\s*([0-9]+(?:[.,][0-9]+)*)|([0-9]+(?:[.,][0-9]+)*)\s*₪|₪/g, (_m, before?: string, after?: string) => {
      const n = before ?? after;
      if (!n) return currency;
      return !rtl && before ? currency + ' ' + n : n + ' ' + currency;
    });
}
