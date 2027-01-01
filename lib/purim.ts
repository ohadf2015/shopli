/** The Hebrew date decides when Purim is, so the page says the right day every year without an edit. */
const HEBREW = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const DAY_MS = 86_400_000;

/** Noon UTC on the next 14 Adar (Adar II in a leap year), today included. */
export function nextPurim(now: Date = new Date()): Date {
  const noon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12));
  for (let i = 0; i < 400; i++) {
    const day = new Date(noon.getTime() + i * DAY_MS);
    const part = Object.fromEntries(HEBREW.formatToParts(day).map((p) => [p.type, p.value]));
    if (part.day === '14' && (part.month === 'Adar' || part.month === 'Adar II')) return day;
  }
  throw new Error('no Purim within 400 days');
}

/** The note above a costume board's pieces, in Hebrew. */
export function purimNote(now: Date = new Date()): string {
  const date = nextPurim(now).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `החג יחול ב-${date}. לפני שמזמינים, בדקו בקופה של אליאקספרס שתאריך ההגעה המשוער מוקדם ממנו.`;
}
