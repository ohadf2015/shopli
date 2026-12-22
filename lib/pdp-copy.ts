import type { RegionConfig } from './regions';

export type PageLang = RegionConfig['lang'];

export const numberLocale = (lang: PageLang) => (lang === 'he' ? 'he-IL' : lang === 'en' ? 'en-US' : lang);

/** The words of the product page that are not in lib/buy-copy.ts, in every page language. */
export interface PdpCopy {
  home: string;
  /** `n` is the formatted count. */
  ratings: (n: string, count: number) => string;
  freeShipping: string;
  specs: string;
  faq: string;
  relatedLabel: string;
  related: string;
  check: {
    label: string;
    heading: string;
    days: (n: number) => string;
    vsUsual: string;
    same: string;
    buyers: string;
    selling: string;
    perDay: (n: string) => string;
    drop: string;
    dropLine: (was: string, seen: number, day: string, now: string) => string;
    dropNote: string;
    chart: (days: number, low: string, high: string) => string;
    daysAgo: (n: number) => string;
    dashed: string;
    daily: string;
    today: string;
  };
}

export const PDP_COPY: Record<PageLang, PdpCopy> = {
  en: {
    home: 'Home',
    ratings: (n) => `${n} buyer ratings`,
    freeShipping: 'Free shipping',
    specs: 'Specifications',
    faq: 'Frequently asked questions',
    relatedLabel: 'Related collections',
    related: 'Related collections',
    check: {
      label: 'Is it a good buy',
      heading: 'Shopli price check',
      days: (n) => `${n} days`,
      vsUsual: 'vs its usual',
      same: 'Same',
      buyers: 'Buyers',
      selling: 'Selling',
      perDay: (n) => `~${n}/day`,
      drop: 'Verified drop: ',
      dropLine: (was, seen, day, now) => `Was ${was} (${seen} daily readings, last on ${day}). Now ${now}.`,
      dropNote: 'Prices we recorded ourselves, not the seller’s list price.',
      chart: (days, low, high) => `Price over the last ${days} days, between ${low} and ${high}`,
      daysAgo: (n) => `${n} days ago`,
      dashed: 'Dashed: days we have no reading',
      daily: 'Price we record daily',
      today: 'Today',
    },
  },
  he: {
    home: 'דף הבית',
    ratings: (n) => `${n} דירוגים מקונים`,
    freeShipping: 'משלוח חינם',
    specs: 'מפרט',
    faq: 'שאלות נפוצות',
    relatedLabel: 'קולקציות קשורות',
    related: 'קולקציות שאולי יעניינו אותך',
    check: {
      label: 'האם כדאי לקנות',
      heading: 'בדיקת מחיר של שופלי',
      days: (n) => `${n} ימים`,
      vsUsual: 'מול הרגיל',
      same: 'כרגיל',
      buyers: 'קונים',
      selling: 'נמכר',
      perDay: (n) => `~${n} ביום`,
      drop: 'ירידה מאומתת: ',
      dropLine: (was, seen, day, now) => `היה ${was} (${seen} ימים, עד ${day}). עכשיו ${now}.`,
      dropNote: 'מחירים שתיעדנו בעצמנו, לא מחיר מחירון של המוכר.',
      chart: (days, low, high) => `מחיר ב-${days} הימים האחרונים, בין ${low} ל-${high}`,
      daysAgo: (n) => `לפני ${n} ימים`,
      dashed: 'מקווקו: ימים בלי נתונים',
      daily: 'מחיר שתיעדנו כל יום',
      today: 'היום',
    },
  },
  fr: {
    home: 'Accueil',
    ratings: (n, count) => (count < 2 ? `${n} note d’acheteur` : `${n} notes d’acheteurs`),
    freeShipping: 'Livraison gratuite',
    specs: 'Caractéristiques',
    faq: 'Questions fréquentes',
    relatedLabel: 'Collections associées',
    related: 'Dans le même esprit',
    check: {
      label: 'Est-ce le bon moment pour acheter',
      heading: 'Le prix suivi par Shopli',
      days: (n) => (n === 1 ? '1 jour' : `${n} jours`),
      vsUsual: 'Par rapport à d’habitude',
      same: 'Identique',
      buyers: 'Acheteurs',
      selling: 'Ventes',
      perDay: (n) => `~${n} par jour`,
      drop: 'Baisse vérifiée : ',
      dropLine: (was, seen, day, now) => `Avant : ${was} (relevé ${seen} jours, le dernier le ${day}). Maintenant : ${now}.`,
      dropNote: 'Des prix que nous avons relevés nous-mêmes, pas le prix catalogue du vendeur.',
      chart: (days, low, high) => `Prix sur les ${days} derniers jours, entre ${low} et ${high}`,
      daysAgo: (n) => `Il y a ${n} jours`,
      dashed: 'Pointillés : jours sans relevé',
      daily: 'Prix relevé chaque jour',
      today: 'Aujourd’hui',
    },
  },
  de: {
    home: 'Startseite',
    ratings: (n, count) => (count === 1 ? `${n} Käuferbewertung` : `${n} Käuferbewertungen`),
    freeShipping: 'Kostenloser Versand',
    specs: 'Produktdaten',
    faq: 'Häufige Fragen',
    relatedLabel: 'Passende Kollektionen',
    related: 'Passende Kollektionen',
    check: {
      label: 'Lohnt sich der Kauf',
      heading: 'Shopli-Preischeck',
      days: (n) => (n === 1 ? '1 Tag' : `${n} Tage`),
      vsUsual: 'Verglichen mit sonst',
      same: 'Gleich',
      buyers: 'Käufer',
      selling: 'Verkauft',
      perDay: (n) => `~${n} pro Tag`,
      drop: 'Geprüfte Preissenkung: ',
      dropLine: (was, seen, day, now) => `Vorher ${was} (an ${seen} Tagen erfasst, zuletzt am ${day}). Jetzt ${now}.`,
      dropNote: 'Preise, die wir selbst erfasst haben, nicht der Listenpreis des Verkäufers.',
      chart: (days, low, high) => `Preis der letzten ${days} Tage, zwischen ${low} und ${high}`,
      daysAgo: (n) => `Vor ${n} Tagen`,
      dashed: 'Gestrichelt: Tage ohne Daten',
      daily: 'Täglich erfasster Preis',
      today: 'Heute',
    },
  },
  es: {
    home: 'Inicio',
    ratings: (n, count) => (count === 1 ? `${n} valoración de compradores` : `${n} valoraciones de compradores`),
    freeShipping: 'Envío gratis',
    specs: 'Especificaciones',
    faq: 'Preguntas frecuentes',
    relatedLabel: 'Colecciones relacionadas',
    related: 'Colecciones relacionadas',
    check: {
      label: '¿Es buen momento para comprar?',
      heading: 'El precio, según Shopli',
      days: (n) => (n === 1 ? '1 día' : `${n} días`),
      vsUsual: 'Frente a lo habitual',
      same: 'Igual',
      buyers: 'Compradores',
      selling: 'Ventas',
      perDay: (n) => `~${n} al día`,
      drop: 'Bajada verificada: ',
      dropLine: (was, seen, day, now) => `Antes costaba ${was} (visto ${seen} días, el último el ${day}). Ahora, ${now}.`,
      dropNote: 'Son precios que hemos registrado nosotros, no el precio de lista del vendedor.',
      chart: (days, low, high) => `Precio de los últimos ${days} días, entre ${low} y ${high}`,
      daysAgo: (n) => `Hace ${n} días`,
      dashed: 'Línea discontinua: días sin datos',
      daily: 'Precio registrado cada día',
      today: 'Hoy',
    },
  },
  it: {
    home: 'Home',
    ratings: (n, count) => (count === 1 ? `${n} valutazione degli acquirenti` : `${n} valutazioni degli acquirenti`),
    freeShipping: 'Spedizione gratuita',
    specs: 'Caratteristiche',
    faq: 'Domande frequenti',
    relatedLabel: 'Collezioni correlate',
    related: 'Collezioni correlate',
    check: {
      label: 'Conviene comprarlo adesso?',
      heading: 'Il prezzo secondo Shopli',
      days: (n) => (n === 1 ? '1 giorno' : `${n} giorni`),
      vsUsual: 'Rispetto al solito',
      same: 'Uguale',
      buyers: 'Acquirenti',
      selling: 'Vendite',
      perDay: (n) => `~${n} al giorno`,
      drop: 'Calo verificato: ',
      dropLine: (was, seen, day, now) => `Prima costava ${was} (visto per ${seen} giorni, l’ultima volta il ${day}). Ora ${now}.`,
      dropNote: 'Prezzi che abbiamo registrato noi, non il prezzo di listino del venditore.',
      chart: (days, low, high) => `Prezzo degli ultimi ${days} giorni, tra ${low} e ${high}`,
      daysAgo: (n) => `${n} giorni fa`,
      dashed: 'Tratteggio: giorni senza dati',
      daily: 'Prezzo registrato ogni giorno',
      today: 'Oggi',
    },
  },
  ru: {
    home: 'Главная',
    ratings: (n) => `оценок от покупателей: ${n}`,
    freeShipping: 'Бесплатная доставка',
    specs: 'Характеристики',
    faq: 'Частые вопросы',
    relatedLabel: 'Похожие подборки',
    related: 'Похожие подборки',
    check: {
      label: 'Стоит ли покупать сейчас',
      heading: 'Проверка цены от Shopli',
      days: (n) => `${n} дн.`,
      vsUsual: 'По сравнению с обычной',
      same: 'Как обычно',
      buyers: 'Покупатели',
      selling: 'Продажи',
      perDay: (n) => `~${n} в день`,
      drop: 'Подтверждённое снижение: ',
      dropLine: (was, seen, day, now) => `Раньше ${was} (записано дней: ${seen}, последний раз ${day}). Сейчас ${now}.`,
      dropNote: 'Эти цены мы записали сами, это не прейскурант продавца.',
      chart: (days, low, high) => `Цена за последние ${days} дн., от ${low} до ${high}`,
      daysAgo: (n) => `${n} дн. назад`,
      dashed: 'Пунктир: дни без данных',
      daily: 'Цена за каждый день',
      today: 'Сегодня',
    },
  },
};
