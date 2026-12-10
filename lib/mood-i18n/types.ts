/** One board's reader-facing copy in one language, in the same order as the board's items and FAQ. */
export interface MoodBoardText {
  metaTitle: string;
  metaDesc: string;
  h1: string;
  intro: string;
  items: { caption: string; note?: string }[];
  faq?: { q: string; a: string }[];
}
