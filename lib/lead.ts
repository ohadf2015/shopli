/** An opener shorter than this says too little alone ("Resistance bands aren't just for warm-ups."), so the next sentence stays with it. */
const LEAD_MIN = 50;
const SENTENCE_END = /[.!?](?=\s+["“„«]?[\p{Lu}\p{Lo}\d¿¡])/gu;

/**
 * The opening sentence, which stays on the page, and the rest, which goes in a fold.
 * A full stop ends a sentence only when a space and the start of a new one follow, so "2.5 mm" and "z. B." stay whole.
 */
export function leadAndRest(text: string): [string, string] {
  const t = (text || '').trim();
  for (const m of t.matchAll(SENTENCE_END)) {
    const lead = t.slice(0, m.index + 1);
    if (lead.length >= LEAD_MIN && !/(^|[\s(])\p{L}\.$/u.test(lead)) return [lead, t.slice(m.index + 1).trim()];
  }
  return [t, ''];
}
