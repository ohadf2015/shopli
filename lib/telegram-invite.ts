import type { RegionConfig } from './regions';

interface InviteCopy { home: string; product: string; join: string }

/** By page language. Russian has none: its region shares the Hebrew channel. */
const COPY: Partial<Record<RegionConfig['lang'], InviteCopy>> = {
  he: {
    home: 'כל בוקר אנחנו מעלים לטלגרם כמה מוצרים מאלי אקספרס עם המחיר בשקלים: ירידות מחיר, רבי מכר ומוצרים שהתחילו להימכר מהר.',
    product: 'כל בוקר אנחנו מעלים לטלגרם כמה מוצרים מאלי אקספרס עם המחיר בשקלים.',
    join: 'הצטרפו לערוץ',
  },
  es: {
    home: 'Cada mañana publicamos en Telegram varios productos de AliExpress con su precio en euros: bajadas de precio, superventas y productos que han empezado a venderse rápido.',
    product: 'Cada mañana publicamos en Telegram varios productos de AliExpress con su precio en euros.',
    join: 'Únete al canal',
  },
  it: {
    home: 'Ogni mattina pubblichiamo su Telegram alcuni prodotti di AliExpress con il prezzo in euro: cali di prezzo, articoli più venduti e prodotti che hanno iniziato a vendersi in fretta.',
    product: 'Ogni mattina pubblichiamo su Telegram alcuni prodotti di AliExpress con il prezzo in euro.',
    join: 'Iscriviti al canale',
  },
};

/** The invitation to the region's Telegram channel, or null when it has no channel or no copy in its language. */
export function telegramInvite(config: Pick<RegionConfig, 'lang' | 'tgChannel'>): (InviteCopy & { url: string }) | null {
  const copy = COPY[config.lang];
  return copy && config.tgChannel ? { ...copy, url: `https://t.me/${config.tgChannel}` } : null;
}
