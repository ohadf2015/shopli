/**
 * Copy for the home deal feed, in every language the site ships.
 *
 * Client-safe on purpose: no database or server imports here. Every number a
 * sentence prints (days of history, minimum drop, feedback floor) is passed in
 * from the module that computes with it, see `FeedNumbers` in lib/feed.ts.
 */

import { ruSales } from './ru-plural';

export type FeedLang = 'he' | 'en' | 'fr' | 'de' | 'es' | 'it' | 'ru';
export type FeedChipId = 'all' | 'drops' | 'fast' | 'under' | 'top';

export interface FeedNumbers {
  /** Days of price history a drop is measured against. */
  windowDays: number;
  /** Smallest drop, in percent, that counts as a price drop. */
  dropPct: number;
  /** Lowest positive-feedback percentage that counts as top rated. */
  topRatedPct: number;
}

export interface FeedCopy {
  heading: string;
  sub: string;
  group: string;
  chips: { all: string; drops: string; fast: string; top: string };
  /** Label of the budget chip, from the formatted amount ("₪33", "€10"). */
  under: (amount: string) => string;
  hint: {
    drops: (n: FeedNumbers) => string;
    fast: string;
    under: (amount: string) => string;
    top: (n: FeedNumbers) => string;
  };
  loadMore: string;
  loading: string;
  error: string;
  retry: string;
  empty: string;
  /** Screen-reader status after the list changes. */
  shown: (count: number) => string;
  /** Card text */
  usually: (amount: string) => string;
  /** The formatted number, and the number itself for languages whose noun depends on it. */
  soldDay: (n: string, count: number) => string;
  surge: (x: string) => string;
  bestSeller: string;
  lowest: (days: number) => string;
  positive: (pct: string) => string;
  /** Mobile strip under the hero. */
  stripLabel: string;
}

const COPY: Record<FeedLang, FeedCopy> = {
  en: {
    heading: 'Explore today’s deals',
    sub: 'Filter by what matters to you. Every price comes from our own daily records.',
    group: 'Filter deals',
    chips: { all: 'All', drops: 'Price drops', fast: 'Selling fast', top: 'Top rated' },
    under: (a) => `Under ${a}`,
    hint: {
      drops: (n) => `At least ${n.dropPct}% below the product’s own usual price over the last ${n.windowDays} days.`,
      fast: 'Ordered most often per day lately, from our daily order counts.',
      under: (a) => `Priced under ${a} today.`,
      top: (n) => `${n.topRatedPct}% or more positive feedback, best first.`,
    },
    loadMore: 'Load more deals',
    loading: 'Loading…',
    error: 'Could not load more deals.',
    retry: 'Try again',
    empty: 'No deals match this filter right now. Try another one.',
    shown: (c) => `${c} deals shown`,
    usually: (a) => `Usually ~${a}`,
    soldDay: (n) => `${n} sold a day lately`,
    surge: (x) => `${x}× more orders`,
    bestSeller: 'Best seller',
    lowest: (d) => `Lowest in ${d} days`,
    positive: (p) => `${p}% positive`,
    stripLabel: 'Deals right now',
  },
  he: {
    heading: 'גלו את הדילים של היום',
    sub: 'סננו לפי מה שחשוב לכם. כל מחיר מגיע מהתיעוד היומי שלנו.',
    group: 'סינון דילים',
    chips: { all: 'הכול', drops: 'ירידות מחיר', fast: 'נמכרים מהר', top: 'דירוג גבוה' },
    under: (a) => `עד ${a}`,
    hint: {
      drops: (n) => `לפחות ${n.dropPct}% מתחת למחיר הרגיל של המוצר עצמו ב-${n.windowDays} הימים האחרונים.`,
      fast: 'המוצרים שהוזמנו הכי הרבה ביום בזמן האחרון, לפי ספירת ההזמנות היומית שלנו.',
      under: (a) => `מוצרים שמחירם היום נמוך מ-${a}.`,
      top: (n) => `${n.topRatedPct}% ביקורות חיוביות ומעלה, מהגבוה לנמוך.`,
    },
    loadMore: 'עוד דילים',
    loading: 'טוען…',
    error: 'לא הצלחנו לטעון עוד דילים.',
    retry: 'לנסות שוב',
    empty: 'אין כרגע דילים שמתאימים לסינון הזה. נסו סינון אחר.',
    shown: (c) => `מוצגים ${c} דילים`,
    usually: (a) => `בדרך כלל ~${a}`,
    soldDay: (n) => `${n} נמכרים ביום בזמן האחרון`,
    surge: (x) => `פי ${x} הזמנות`,
    bestSeller: 'רב מכר',
    lowest: (d) => `המחיר הנמוך ב-${d} ימים`,
    positive: (p) => `${p}% חיוביות`,
    stripLabel: 'דילים עכשיו',
  },
  fr: {
    heading: 'Explorez les offres du jour',
    sub: 'Filtrez selon ce qui compte pour vous. Chaque prix vient de nos relevés quotidiens.',
    group: 'Filtrer les offres',
    chips: { all: 'Tout', drops: 'Baisses de prix', fast: 'Se vendent vite', top: 'Mieux notés' },
    under: (a) => `Moins de ${a}`,
    hint: {
      drops: (n) => `Au moins ${n.dropPct} % sous le prix habituel du produit sur les ${n.windowDays} derniers jours.`,
      fast: 'Les plus commandés par jour ces derniers temps, d’après nos relevés quotidiens de commandes.',
      under: (a) => `Prix inférieur à ${a} aujourd’hui.`,
      top: (n) => `${n.topRatedPct} % d’avis positifs ou plus, du meilleur au moins bon.`,
    },
    loadMore: 'Voir plus d’offres',
    loading: 'Chargement…',
    error: 'Impossible de charger d’autres offres.',
    retry: 'Réessayer',
    empty: 'Aucune offre ne correspond à ce filtre pour le moment. Essayez-en un autre.',
    shown: (c) => `${c} offres affichées`,
    usually: (a) => `Habituellement ~${a}`,
    soldDay: (n) => `${n} vendus par jour récemment`,
    surge: (x) => `${x}× plus de commandes`,
    bestSeller: 'Meilleure vente',
    lowest: (d) => `Plus bas sur ${d} jours`,
    positive: (p) => `${p} % positifs`,
    stripLabel: 'Offres du moment',
  },
  de: {
    heading: 'Die heutigen Angebote entdecken',
    sub: 'Filtern Sie nach dem, was Ihnen wichtig ist. Jeder Preis stammt aus unseren täglichen Aufzeichnungen.',
    group: 'Angebote filtern',
    chips: { all: 'Alle', drops: 'Preissenkungen', fast: 'Gehen schnell weg', top: 'Bestbewertet' },
    under: (a) => `Unter ${a}`,
    hint: {
      drops: (n) => `Mindestens ${n.dropPct} % unter dem üblichen Preis des Produkts der letzten ${n.windowDays} Tage.`,
      fast: 'Zuletzt am häufigsten pro Tag bestellt, nach unseren täglichen Bestellzahlen.',
      under: (a) => `Heute für weniger als ${a} zu haben.`,
      top: (n) => `${n.topRatedPct} % oder mehr positive Bewertungen, die besten zuerst.`,
    },
    loadMore: 'Mehr Angebote laden',
    loading: 'Lädt…',
    error: 'Weitere Angebote konnten nicht geladen werden.',
    retry: 'Erneut versuchen',
    empty: 'Zu diesem Filter gibt es gerade keine Angebote. Probieren Sie einen anderen.',
    shown: (c) => `${c} Angebote angezeigt`,
    usually: (a) => `Üblich ~${a}`,
    soldDay: (n) => `zuletzt ${n} Verkäufe pro Tag`,
    surge: (x) => `${x}× mehr Bestellungen`,
    bestSeller: 'Bestseller',
    lowest: (d) => `Tiefster Preis in ${d} Tagen`,
    positive: (p) => `${p} % positiv`,
    stripLabel: 'Angebote jetzt',
  },
  es: {
    heading: 'Explora las ofertas de hoy',
    sub: 'Filtra por lo que te importa. Cada precio sale de nuestros registros diarios.',
    group: 'Filtrar ofertas',
    chips: { all: 'Todo', drops: 'Bajadas de precio', fast: 'Se venden rápido', top: 'Mejor valorados' },
    under: (a) => `Menos de ${a}`,
    hint: {
      drops: (n) => `Al menos un ${n.dropPct} % por debajo del precio habitual del propio producto en los últimos ${n.windowDays} días.`,
      fast: 'Los más pedidos al día últimamente, según nuestro recuento diario de pedidos.',
      under: (a) => `Precio inferior a ${a} hoy.`,
      top: (n) => `${n.topRatedPct} % o más de valoraciones positivas, de mayor a menor.`,
    },
    loadMore: 'Cargar más ofertas',
    loading: 'Cargando…',
    error: 'No se pudieron cargar más ofertas.',
    retry: 'Reintentar',
    empty: 'Ahora mismo no hay ofertas para este filtro. Prueba con otro.',
    shown: (c) => `${c} ofertas mostradas`,
    usually: (a) => `Habitual ~${a}`,
    soldDay: (n) => `${n} vendidos al día últimamente`,
    surge: (x) => `${x}× más pedidos`,
    bestSeller: 'Más vendido',
    lowest: (d) => `El más bajo en ${d} días`,
    positive: (p) => `${p} % positivas`,
    stripLabel: 'Ofertas ahora',
  },
  it: {
    heading: 'Scopri le offerte di oggi',
    sub: 'Filtra in base a ciò che conta per te. Ogni prezzo viene dalle nostre rilevazioni quotidiane.',
    group: 'Filtra le offerte',
    chips: { all: 'Tutte', drops: 'Cali di prezzo', fast: 'Si vendono in fretta', top: 'Più votate' },
    under: (a) => `Sotto ${a}`,
    hint: {
      drops: (n) => `Almeno il ${n.dropPct}% sotto il prezzo abituale del prodotto negli ultimi ${n.windowDays} giorni.`,
      fast: 'I più ordinati al giorno di recente, secondo il nostro conteggio quotidiano degli ordini.',
      under: (a) => `Prezzo sotto ${a} oggi.`,
      top: (n) => `${n.topRatedPct}% o più di feedback positivi, dai migliori.`,
    },
    loadMore: 'Carica altre offerte',
    loading: 'Caricamento…',
    error: 'Non è stato possibile caricare altre offerte.',
    retry: 'Riprova',
    empty: 'Al momento nessuna offerta corrisponde a questo filtro. Provane un altro.',
    shown: (c) => `${c} offerte mostrate`,
    usually: (a) => `Di solito ~${a}`,
    soldDay: (n) => `${n} venduti al giorno di recente`,
    surge: (x) => `${x}× più ordini`,
    bestSeller: 'Più venduto',
    lowest: (d) => `Il più basso in ${d} giorni`,
    positive: (p) => `${p}% positivi`,
    stripLabel: 'Offerte ora',
  },
  ru: {
    heading: 'Предложения на сегодня',
    sub: 'Фильтруйте по тому, что важно вам. Каждая цена взята из наших ежедневных записей.',
    group: 'Фильтр предложений',
    chips: { all: 'Все', drops: 'Снижение цены', fast: 'Быстро раскупают', top: 'Высокий рейтинг' },
    under: (a) => `Дешевле ${a}`,
    hint: {
      drops: (n) => `Минимум на ${n.dropPct}% ниже обычной цены самого товара за последние ${n.windowDays} дн.`,
      fast: 'Чаще всего заказывали в день за последнее время, по нашему ежедневному подсчёту заказов.',
      under: (a) => `Сегодня стоят дешевле ${a}.`,
      top: (n) => `${n.topRatedPct}% положительных отзывов и выше, лучшие сначала.`,
    },
    loadMore: 'Показать ещё',
    loading: 'Загрузка…',
    error: 'Не удалось загрузить ещё предложения.',
    retry: 'Повторить',
    empty: 'Сейчас нет предложений для этого фильтра. Попробуйте другой.',
    shown: (c) => `Показано предложений: ${c}`,
    usually: (a) => `Обычно ~${a}`,
    soldDay: (n, count) => `в последнее время ${n} ${ruSales(count)} в день`,
    surge: (x) => `в ${x} раза больше заказов`,
    bestSeller: 'Бестселлер',
    lowest: (d) => `Минимум за ${d} дн.`,
    positive: (p) => `${p}% положительных`,
    stripLabel: 'Предложения сейчас',
  },
};

export function feedCopy(lang: string | undefined): FeedCopy {
  return COPY[(lang as FeedLang) in COPY ? (lang as FeedLang) : 'en'];
}

export const FEED_LANGS = Object.keys(COPY) as FeedLang[];
