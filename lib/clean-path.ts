/**
 * Links copied out of chat apps and markdown often arrive with the formatting
 * still attached ("/il/aliexpress-deals**" from a bolded link). Those are real
 * visits that would otherwise end on the not-found page. Returns the clean path
 * to send them to, or null when the path has no trailing asterisks.
 */
export function stripTrailingStars(pathname: string): string | null {
  const m = /(?:\*|%2A)+$/i.exec(pathname);
  if (!m) return null;
  const clean = pathname.slice(0, m.index).replace(/\/+$/, '');
  return clean ? clean : null;
}
