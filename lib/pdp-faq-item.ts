import type { FaqTopic } from './pdp-faq-copy';

export interface FaqQuote {
  text: string;
  /** The buyer's country in the page's language, '' when unknown. */
  from: string;
}

export interface FaqItem {
  topic: FaqTopic;
  q: string;
  quotes: FaqQuote[];
  /** Counts and prices; stands after the quotes. */
  fact: string;
  /** Shares of 100 behind the fact: one for a count of reviews, three (small, true, large) for fit. */
  meter?: number[];
}

/** The answer as one text, the same words the page shows, for structured data and the Markdown copy. */
export function faqAnswer(item: FaqItem): string {
  return [...item.quotes.map((q) => `"${q.text}"${q.from ? ` (${q.from})` : ''}`), item.fact].filter(Boolean).join(' ');
}
