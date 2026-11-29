import { CAMPAIGN_MIN_RATE, type PoolKind } from './campaigns';

export type SalesLang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';

interface SalesCopy {
  title: (sale: string) => string;
  description: (sale: string) => string;
  idleTitle: string;
  idleDescription: string;
  live: string;
  subtitle: string;
  endsIn: string;
  startsIn: string;
  nextUp: (sale: string, date: string) => string;
  idle: string;
  idleNext: (date: string) => string;
  toDeals: string;
  ended: string;
  units: [string, string, string, string];
  pools: Record<PoolKind, string>;
}

const R = CAMPAIGN_MIN_RATE;

const COPY: Record<SalesLang, SalesCopy> = {
  en: {
    title: (s) => `AliExpress ${s} Sale: Top-Rated Picks | Shopli`,
    description: (s) => `The best-rated items from the AliExpress ${s} sale. Only products buyers rate ${R}% or higher, with a live countdown to the end.`,
    idleTitle: 'AliExpress Sales: What Is On Next | Shopli',
    idleDescription: 'When the next AliExpress sale starts, with the best-rated picks from it once it opens.',
    live: 'Live now',
    subtitle: `Picked from the AliExpress sale: only items buyers rate ${R}% or higher.`,
    endsIn: 'Ends in',
    startsIn: 'Starts in',
    nextUp: (s, d) => `Next up: ${s}, from ${d}`,
    idle: 'No AliExpress sale is running right now.',
    idleNext: (d) => `The next one starts on ${d}.`,
    toDeals: "See today's deals",
    ended: 'This sale has just ended.',
    units: ['days', 'hrs', 'min', 'sec'],
    pools: { bestsellers: 'Bestsellers', bigsave: 'Big savings', brands: 'Top brands' },
  },
  he: {
    title: (s) => `מבצע ${s} באליאקספרס: הנבחרים של שופלי`,
    description: (s) => `המוצרים עם הדירוג הכי גבוה ממבצע ${s} של אליאקספרס. רק מוצרים שהקונים נתנו להם ${R}% ומעלה, עם ספירה לאחור עד סוף המבצע.`,
    idleTitle: 'מבצעי אליאקספרס: מה המבצע הבא | שופלי',
    idleDescription: 'מתי מתחיל המבצע הבא של אליאקספרס, ואילו מוצרים שווים בו ברגע שהוא נפתח.',
    live: 'המבצע פעיל עכשיו',
    subtitle: `בחרנו מתוך מבצע אליאקספרס רק מוצרים שהקונים נתנו להם ${R}% ומעלה.`,
    endsIn: 'המבצע נגמר בעוד',
    startsIn: 'המבצע מתחיל בעוד',
    nextUp: (s, d) => `המבצע הבא: ${s}, החל מ־${d}`,
    idle: 'כרגע אין מבצע פעיל באליאקספרס.',
    idleNext: (d) => `המבצע הבא מתחיל ב־${d}.`,
    toDeals: 'לדילים של היום',
    ended: 'המבצע הזה הסתיים עכשיו.',
    units: ['ימים', 'שעות', 'דקות', 'שניות'],
    pools: { bestsellers: 'הנמכרים ביותר', bigsave: 'הנחות גדולות', brands: 'מותגים מובילים' },
  },
  fr: {
    title: (s) => `Soldes ${s} AliExpress : les mieux notés | Shopli`,
    description: (s) => `Les articles les mieux notés des soldes ${s} d’AliExpress. Uniquement des produits notés ${R} % ou plus par les acheteurs, avec le compte à rebours jusqu’à la fin.`,
    idleTitle: 'Soldes AliExpress : la prochaine opération | Shopli',
    idleDescription: 'La date des prochaines soldes AliExpress, et les articles les mieux notés dès leur ouverture.',
    live: 'En ce moment',
    subtitle: `Notre sélection dans les soldes AliExpress : uniquement des articles notés ${R} % ou plus par les acheteurs.`,
    endsIn: 'Fin dans',
    startsIn: 'Début dans',
    nextUp: (s, d) => `Ensuite : ${s}, à partir du ${d}`,
    idle: 'Aucune promo AliExpress en ce moment.',
    idleNext: (d) => `La prochaine commence le ${d}.`,
    toDeals: 'Voir les bons plans du jour',
    ended: 'Ces soldes viennent de se terminer.',
    units: ['jours', 'h', 'min', 's'],
    pools: { bestsellers: 'Meilleures ventes', bigsave: 'Grosses remises', brands: 'Grandes marques' },
  },
  de: {
    title: (s) => `AliExpress ${s} Sale: bestbewertete Artikel | Shopli`,
    description: (s) => `Die bestbewerteten Artikel aus dem AliExpress ${s} Sale. Nur Produkte, die Käufer mit ${R} % oder besser bewerten, mit Countdown bis zum Ende.`,
    idleTitle: 'AliExpress Sales: der nächste Termin | Shopli',
    idleDescription: 'Wann der nächste AliExpress Sale beginnt, und die bestbewerteten Artikel, sobald er läuft.',
    live: 'Läuft gerade',
    subtitle: `Aus dem AliExpress Sale ausgewählt: nur Artikel, die Käufer mit ${R} % oder besser bewerten.`,
    endsIn: 'Endet in',
    startsIn: 'Startet in',
    nextUp: (s, d) => `Als Nächstes: ${s}, ab dem ${d}`,
    idle: 'Gerade läuft kein AliExpress Sale.',
    idleNext: (d) => `Der nächste beginnt am ${d}.`,
    toDeals: 'Zu den Deals von heute',
    ended: 'Dieser Sale ist gerade zu Ende gegangen.',
    units: ['Tage', 'Std.', 'Min.', 'Sek.'],
    pools: { bestsellers: 'Bestseller', bigsave: 'Große Rabatte', brands: 'Top-Marken' },
  },
  es: {
    title: (s) => `Rebajas ${s} de AliExpress: lo mejor valorado | Shopli`,
    description: (s) => `Los productos mejor valorados de las rebajas ${s} de AliExpress. Solo artículos con un ${R} % o más de valoraciones positivas, con la cuenta atrás hasta el final.`,
    idleTitle: 'Rebajas de AliExpress: la próxima campaña | Shopli',
    idleDescription: 'Cuándo empiezan las próximas rebajas de AliExpress, y lo mejor valorado en cuanto abran.',
    live: 'En marcha',
    subtitle: `Elegidos de las rebajas de AliExpress: solo productos con un ${R} % o más de valoraciones positivas.`,
    endsIn: 'Termina en',
    startsIn: 'Empieza en',
    nextUp: (s, d) => `Después: ${s}, desde el ${d}`,
    idle: 'Ahora mismo no hay rebajas de AliExpress en marcha.',
    idleNext: (d) => `Las próximas empiezan el ${d}.`,
    toDeals: 'Ver las ofertas de hoy',
    ended: 'Estas rebajas acaban de terminar.',
    units: ['días', 'horas', 'min', 'seg'],
    pools: { bestsellers: 'Más vendidos', bigsave: 'Grandes descuentos', brands: 'Grandes marcas' },
  },
  it: {
    title: (s) => `Saldi ${s} AliExpress: i più votati | Shopli`,
    description: (s) => `I prodotti più votati dei saldi ${s} di AliExpress. Solo articoli con il ${R}% o più di giudizi positivi, con il conto alla rovescia fino alla fine.`,
    idleTitle: 'Saldi AliExpress: la prossima campagna | Shopli',
    idleDescription: 'Quando iniziano i prossimi saldi AliExpress, e i prodotti più votati appena aprono.',
    live: 'In corso',
    subtitle: `Scelti tra i saldi AliExpress: solo prodotti con il ${R}% o più di giudizi positivi.`,
    endsIn: 'Finisce tra',
    startsIn: 'Inizia tra',
    nextUp: (s, d) => `Poi: ${s}, dal ${d}`,
    idle: 'Al momento non ci sono saldi AliExpress in corso.',
    idleNext: (d) => `I prossimi iniziano il ${d}.`,
    toDeals: 'Vedi le offerte di oggi',
    ended: 'Questi saldi sono appena finiti.',
    units: ['giorni', 'ore', 'min', 'sec'],
    pools: { bestsellers: 'I più venduti', bigsave: 'Grandi sconti', brands: 'Grandi marchi' },
  },
  ru: {
    title: (s) => `${s} на AliExpress: лучшие по оценкам | Shopli`,
    description: (s) => `Товары с лучшими оценками из распродажи «${s}» на AliExpress. Только то, что покупатели оценили на ${R}% и выше, и счётчик до конца распродажи.`,
    idleTitle: 'Распродажи AliExpress: когда следующая | Shopli',
    idleDescription: 'Когда начнётся следующая распродажа AliExpress и какие товары в ней лучшие по оценкам.',
    live: 'Распродажа идёт',
    subtitle: `Выбрали из распродажи AliExpress только товары, которые покупатели оценили на ${R}% и выше.`,
    endsIn: 'До конца',
    startsIn: 'До начала',
    nextUp: (s, d) => `Следующая: ${s}, с ${d}`,
    idle: 'Сейчас на AliExpress нет распродажи.',
    idleNext: (d) => `Следующая начнётся ${d}.`,
    toDeals: 'Смотреть скидки дня',
    ended: 'Эта распродажа только что закончилась.',
    units: ['дн.', 'ч', 'мин', 'сек'],
    pools: { bestsellers: 'Хиты продаж', bigsave: 'Большие скидки', brands: 'Топ-бренды' },
  },
};

export function salesCopy(lang: string): SalesCopy {
  return COPY[(lang in COPY ? lang : 'en') as SalesLang];
}

const SALE_NAMES: Array<[RegExp, Partial<Record<SalesLang, string>> & { en: string }]> = [
  [/black|super friday/i, { en: 'Black Friday', he: 'בלאק פריידי', ru: 'Чёрная пятница' }],
  [/cyber monday/i, { en: 'Cyber Monday', he: 'סייבר מאנדיי', ru: 'Киберпонедельник' }],
  [/11\.11|single'?s day/i, { en: '11.11' }],
  [/christmas|xmas/i, { en: 'Christmas', he: 'כריסמס', fr: 'Noël', de: 'Weihnachten', es: 'Navidad', it: 'Natale', ru: 'Рождество' }],
  [/new year/i, { en: 'New Year', he: 'השנה החדשה', fr: 'Nouvel An', de: 'Neujahr', es: 'Año Nuevo', it: 'Capodanno', ru: 'Новый год' }],
];

/** "Black/Super Friday" as a shopper in that language would say it; unknown sales keep AliExpress' name. */
export function saleName(raw: string, lang: string): string {
  const hit = SALE_NAMES.find(([re]) => re.test(raw));
  if (!hit) return raw;
  return hit[1][lang as SalesLang] || hit[1].en;
}

/** Sale days are UTC days (lib/campaigns.ts), so dates print in UTC too. */
export function saleDate(ms: number, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(ms);
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}
