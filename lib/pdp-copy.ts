import { plural, type PageLang } from './page-format';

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
    /** The stamp and the sentence when the price on the page is too old to judge. */
    old: string;
    oldWhy: (day: string, usual: string) => string;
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
    ratings: (n, count) => plural('en', count, `${n} buyer rating`, `${n} buyer ratings`),
    freeShipping: 'Free shipping',
    specs: 'Specifications',
    faq: 'Frequently asked questions',
    relatedLabel: 'Related collections',
    related: 'Related collections',
    check: {
      label: 'Is it a good buy',
      heading: 'Shopli price check',
      days: (n) => plural('en', n, `${n} day`, `${n} days`),
      old: 'Price not current',
      oldWhy: (day, usual) => `We last read this price on ${day}, so we can’t say if it’s a good one today. It usually costs around ${usual}.`,
      vsUsual: 'vs its usual',
      same: 'Same',
      buyers: 'Buyers',
      selling: 'Selling',
      perDay: (n) => `~${n}/day`,
      drop: 'Verified drop: ',
      dropLine: (was, seen, day, now) => `Was ${was} (${seen} daily readings, last on ${day}). Now ${now}.`,
      dropNote: 'Prices we recorded ourselves, not the seller’s list price.',
      chart: (days, low, high) => `Price over the last ${days} days, between ${low} and ${high}`,
      daysAgo: (n) => plural('en', n, `${n} day ago`, `${n} days ago`),
      dashed: 'Dashed: days we have no reading',
      daily: 'Price we record daily',
      today: 'Today',
    },
  },
  he: {
    home: 'דף הבית',
    ratings: (n, count) => plural('he', count, 'דירוג אחד מקונה', `${n} דירוגים מקונים`),
    freeShipping: 'משלוח חינם',
    specs: 'מפרט',
    faq: 'שאלות נפוצות',
    relatedLabel: 'קולקציות קשורות',
    related: 'קולקציות שאולי יעניינו אותך',
    check: {
      label: 'האם כדאי לקנות',
      heading: 'בדיקת מחיר של שופלי',
      days: (n) => plural('he', n, 'יום אחד', `${n} ימים`),
      old: 'המחיר לא עדכני',
      oldWhy: (day, usual) => `קראנו את המחיר הזה לאחרונה ב־${day}, ולכן אי אפשר לומר אם הוא טוב היום. בדרך כלל הוא סביב ${usual}.`,
      vsUsual: 'מול הרגיל',
      same: 'כרגיל',
      buyers: 'קונים',
      selling: 'נמכר',
      perDay: (n) => `~${n} ביום`,
      drop: 'ירידה מאומתת: ',
      dropLine: (was, seen, day, now) => `היה ${was} (${seen} ימים, עד ${day}). עכשיו ${now}.`,
      dropNote: 'מחירים שתיעדנו בעצמנו, לא מחיר מחירון של המוכר.',
      chart: (days, low, high) => `מחיר ב-${days} הימים האחרונים, בין ${low} ל-${high}`,
      daysAgo: (n) => plural('he', n, 'לפני יום אחד', `לפני ${n} ימים`),
      dashed: 'מקווקו: ימים בלי נתונים',
      daily: 'מחיר שתיעדנו כל יום',
      today: 'היום',
    },
  },
  fr: {
    home: 'Accueil',
    ratings: (n, count) => plural('fr', count, `${n} note d’acheteur`, `${n} notes d’acheteurs`),
    freeShipping: 'Livraison gratuite',
    specs: 'Caractéristiques',
    faq: 'Questions fréquentes',
    relatedLabel: 'Collections associées',
    related: 'Dans le même esprit',
    check: {
      label: 'Est-ce le bon moment pour acheter',
      heading: 'Le prix suivi par Shopli',
      days: (n) => plural('fr', n, `${n} jour`, `${n} jours`),
      old: 'Prix à revérifier',
      oldWhy: (day, usual) => `Nous avons relevé ce prix pour la dernière fois le ${day} : impossible de dire s’il est intéressant aujourd’hui. D’habitude, il tourne autour de ${usual}.`,
      vsUsual: 'Par rapport à d’habitude',
      same: 'Identique',
      buyers: 'Acheteurs',
      selling: 'Ventes',
      perDay: (n) => `~${n} par jour`,
      drop: 'Baisse vérifiée : ',
      dropLine: (was, seen, day, now) => `Avant : ${was} (relevé ${plural('fr', seen, `${seen} jour`, `${seen} jours`)}, le dernier le ${day}). Maintenant : ${now}.`,
      dropNote: 'Des prix que nous avons relevés nous-mêmes, pas le prix catalogue du vendeur.',
      chart: (days, low, high) => `Prix sur ${plural('fr', days, `${days} jour`, `les ${days} derniers jours`)}, entre ${low} et ${high}`,
      daysAgo: (n) => plural('fr', n, `Il y a ${n} jour`, `Il y a ${n} jours`),
      dashed: 'Pointillés : jours sans relevé',
      daily: 'Prix relevé chaque jour',
      today: 'Aujourd’hui',
    },
  },
  de: {
    home: 'Startseite',
    ratings: (n, count) => plural('de', count, `${n} Käuferbewertung`, `${n} Käuferbewertungen`),
    freeShipping: 'Kostenloser Versand',
    specs: 'Produktdaten',
    faq: 'Häufige Fragen',
    relatedLabel: 'Passende Kollektionen',
    related: 'Passende Kollektionen',
    check: {
      label: 'Lohnt sich der Kauf',
      heading: 'Shopli-Preischeck',
      days: (n) => plural('de', n, `${n} Tag`, `${n} Tage`),
      old: 'Preis nicht aktuell',
      oldWhy: (day, usual) => `Wir haben diesen Preis zuletzt am ${day} erfasst und können nicht sagen, ob er heute gut ist. Üblich sind rund ${usual}.`,
      vsUsual: 'Verglichen mit sonst',
      same: 'Gleich',
      buyers: 'Käufer',
      selling: 'Verkauft',
      perDay: (n) => `~${n} pro Tag`,
      drop: 'Geprüfte Preissenkung: ',
      dropLine: (was, seen, day, now) => `Vorher ${was} (an ${plural('de', seen, `${seen} Tag`, `${seen} Tagen`)} erfasst, zuletzt am ${day}). Jetzt ${now}.`,
      dropNote: 'Preise, die wir selbst erfasst haben, nicht der Listenpreis des Verkäufers.',
      chart: (days, low, high) => `Preis ${plural('de', days, `über ${days} Tag`, `der letzten ${days} Tage`)}, zwischen ${low} und ${high}`,
      daysAgo: (n) => plural('de', n, `Vor ${n} Tag`, `Vor ${n} Tagen`),
      dashed: 'Gestrichelt: Tage ohne Daten',
      daily: 'Täglich erfasster Preis',
      today: 'Heute',
    },
  },
  es: {
    home: 'Inicio',
    ratings: (n, count) => plural('es', count, `${n} valoración de compradores`, `${n} valoraciones de compradores`),
    freeShipping: 'Envío gratis',
    specs: 'Especificaciones',
    faq: 'Preguntas frecuentes',
    relatedLabel: 'Colecciones relacionadas',
    related: 'Colecciones relacionadas',
    check: {
      label: '¿Es buen momento para comprar?',
      heading: 'El precio, según Shopli',
      days: (n) => plural('es', n, `${n} día`, `${n} días`),
      old: 'Precio sin actualizar',
      oldWhy: (day, usual) => `Vimos este precio por última vez el ${day}, así que no podemos decir si hoy es bueno. Lo habitual son unos ${usual}.`,
      vsUsual: 'Frente a lo habitual',
      same: 'Igual',
      buyers: 'Compradores',
      selling: 'Ventas',
      perDay: (n) => `~${n} al día`,
      drop: 'Bajada verificada: ',
      dropLine: (was, seen, day, now) => `Antes costaba ${was} (visto ${plural('es', seen, `${seen} día`, `${seen} días`)}, el último el ${day}). Ahora, ${now}.`,
      dropNote: 'Son precios que hemos registrado nosotros, no el precio de lista del vendedor.',
      chart: (days, low, high) => `Precio ${plural('es', days, `en ${days} día`, `de los últimos ${days} días`)}, entre ${low} y ${high}`,
      daysAgo: (n) => plural('es', n, `Hace ${n} día`, `Hace ${n} días`),
      dashed: 'Línea discontinua: días sin datos',
      daily: 'Precio registrado cada día',
      today: 'Hoy',
    },
  },
  it: {
    home: 'Home',
    ratings: (n, count) => plural('it', count, `${n} valutazione degli acquirenti`, `${n} valutazioni degli acquirenti`),
    freeShipping: 'Spedizione gratuita',
    specs: 'Caratteristiche',
    faq: 'Domande frequenti',
    relatedLabel: 'Collezioni correlate',
    related: 'Collezioni correlate',
    check: {
      label: 'Conviene comprarlo adesso?',
      heading: 'Il prezzo secondo Shopli',
      days: (n) => plural('it', n, `${n} giorno`, `${n} giorni`),
      old: 'Prezzo non aggiornato',
      oldWhy: (day, usual) => `Abbiamo visto questo prezzo l’ultima volta il ${day}, quindi non possiamo dire se oggi conviene. Di solito costa circa ${usual}.`,
      vsUsual: 'Rispetto al solito',
      same: 'Uguale',
      buyers: 'Acquirenti',
      selling: 'Vendite',
      perDay: (n) => `~${n} al giorno`,
      drop: 'Calo verificato: ',
      dropLine: (was, seen, day, now) => `Prima costava ${was} (visto per ${plural('it', seen, `${seen} giorno`, `${seen} giorni`)}, l’ultima volta il ${day}). Ora ${now}.`,
      dropNote: 'Prezzi che abbiamo registrato noi, non il prezzo di listino del venditore.',
      chart: (days, low, high) => `Prezzo ${plural('it', days, `in ${days} giorno`, `degli ultimi ${days} giorni`)}, tra ${low} e ${high}`,
      daysAgo: (n) => plural('it', n, `${n} giorno fa`, `${n} giorni fa`),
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
      old: 'Цена устарела',
      oldWhy: (day, usual) => `Последний раз мы видели эту цену ${day}, поэтому не можем сказать, выгодна ли она сегодня. Обычно около ${usual}.`,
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
      daily: 'Цена, записанная за каждый день',
      today: 'Сегодня',
    },
  },
};
