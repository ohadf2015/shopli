import type { RegionConfig } from './regions';

interface InviteCopy {
  home: string;
  product: string;
  /** For the footer of every page. Hebrew only for now. */
  footer?: string;
  join: string;
}

/** By page language. Russian has none: its region shares the Hebrew channel. */
const COPY: Partial<Record<RegionConfig['lang'], InviteCopy>> = {
  he: {
    home: 'כל בוקר אנחנו מחפשים באלי אקספרס מוצרים שהמחיר שלהם ירד, ומפרסמים אותם בטלגרם עם המחיר הקודם והמחיר של היום בשקלים.',
    product: 'כל בוקר אנחנו מחפשים באלי אקספרס מוצרים שהמחיר שלהם ירד, ומפרסמים אותם בטלגרם.',
    footer: 'ירידות מחיר שבדקנו באלי אקספרס וחידוני מחיר, כל בוקר בטלגרם.',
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

export function telegramInvite(config: Pick<RegionConfig, 'lang' | 'tgChannel'>): (InviteCopy & { url: string }) | null {
  const copy = COPY[config.lang];
  return copy && config.tgChannel ? { ...copy, url: `https://t.me/${config.tgChannel}` } : null;
}
