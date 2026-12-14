import { PICK_WINDOW_DAYS, DUPLICATE_OVERLAP } from './ranking';
import { titleTokenOverlap } from './similar';
import { MIN_READINGS } from './verdict';
import { ruSales } from './ru-plural';
import { DECK_PATH, deckNavLabel, deckPath } from './deck-nav';

export { DECK_PATH, deckPath };

/**
 * The "Surprise me" deal deck: one deal at a time, from our own daily records.
 *
 * This module is the part the browser runs, so it stays pure and imports only
 * other pure modules (never lib/picks.ts, which pulls the database driver into
 * whatever bundle reaches it). The server builds the cards in lib/deck-build.ts.
 *
 * Every card carries exactly one chip, and a chip is only ever one of three
 * things we measured: a price below the product's own usual price, orders per
 * day, or the buyers' positive-feedback percentage. There is no countdown, no
 * stock level and no viewer count here, because none of those exist in our data.
 */

export type DeckChipKind = 'drop' | 'sold' | 'rated';

export interface DeckChip {
  kind: DeckChipKind;
  /** Percent below its usual price, orders per day, or percent positive feedback. */
  value: number;
}

export interface DeckCard {
  id: string;
  title: string;
  price: number;
  imageUrl: string;
  category: string;
  chip: DeckChip;
  /** Our daily price readings, [days before the latest reading, price]. Empty below MIN_READINGS. */
  hist: Array<[number, number]>;
  /** YYYY-MM-DD of the latest reading, the right end of the price line. */
  asOf: string;
  rating: number;
  volume: number;
}

/** Cards per kind the server sends: enough for a long session, small enough to ship as JSON with the page. */
export const DECK_PER_KIND = 40;

/** Fewer readings than this and the price line is not drawn (the same bar the product page uses for its verdict). */
export const DECK_MIN_READINGS = MIN_READINGS;
/** The price line covers the same window the picks are judged over. */
export const DECK_WINDOW_DAYS = PICK_WINDOW_DAYS;

/** Cards whose titles overlap this much are the same product from another seller. */
export const DECK_SAME_PRODUCT = DUPLICATE_OVERLAP;
/** A "not for me" also skips cards this close in title, even when AliExpress files them in another category. */
export const DECK_SIMILAR_OVERLAP = 0.3;

// ---------------------------------------------------------------- shuffle

/** Small seeded generator: the same session seed always gives the same order, and the server needs none. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Drops, fast sellers and top-rated items, shuffled per session and interleaved
 * so no kind runs for long; a kind with nothing in it just costs nothing.
 * Two neighbours from one category are pulled apart when another card can go between.
 */
export function mixDeck(cards: DeckCard[], seed: number): DeckCard[] {
  const rand = seededRandom(seed);
  const kinds: DeckChipKind[] = shuffled(['drop', 'sold', 'rated'] as DeckChipKind[], rand);
  const buckets = kinds.map((k) => shuffled(cards.filter((c) => c.chip.kind === k), rand));
  const out: DeckCard[] = [];
  for (let round = 0; ; round++) {
    let added = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        out.push(bucket[round]);
        added = true;
      }
    }
    if (!added) break;
  }
  // Greedy pass: the next card is the first in line (within a short look-ahead) from another category than the last one.
  const spaced: DeckCard[] = [];
  const left = out.slice();
  while (left.length) {
    const last = spaced[spaced.length - 1];
    let at = 0;
    // A category holding half of what is left goes first, or it would end up bunched at the tail.
    const counts = new Map<string, number>();
    for (const c of left) if (c.category) counts.set(c.category, (counts.get(c.category) || 0) + 1);
    const heavy = [...counts].find(([cat, n]) => n * 2 > left.length && cat !== last?.category)?.[0];
    if (heavy) at = left.findIndex((c) => c.category === heavy);
    else if (last?.category) {
      const alt = left.slice(0, 7).findIndex((c) => c.category !== last.category);
      if (alt > 0) at = alt;
    }
    spaced.push(...left.splice(at, 1));
  }
  return spaced;
}

// ---------------------------------------------------------------- not for me

export interface DislikeProfile {
  ids: string[];
  categories: Record<string, number>;
}

/**
 * What a "not for me" does to the cards still to come: the same product from
 * another seller goes, near-identical titles go, and the rest of that category
 * moves to the back instead of vanishing, so the deck can never run dry.
 */
export function skipSimilar(queue: DeckCard[], dislike: Pick<DeckCard, 'id' | 'title' | 'category'>): DeckCard[] {
  const kept: DeckCard[] = [];
  const later: DeckCard[] = [];
  for (const c of queue) {
    if (c.id === dislike.id) continue;
    const overlap = titleTokenOverlap(c.title, dislike.title);
    if (overlap >= DECK_SIMILAR_OVERLAP) continue;
    if (dislike.category && c.category === dislike.category) later.push(c);
    else kept.push(c);
  }
  return [...kept, ...later];
}

/** The deck for a visitor who has said "not for me" before: those products gone, disliked categories last. */
export function applyDislikes(cards: DeckCard[], nfm: DislikeProfile): DeckCard[] {
  const hidden = new Set(nfm.ids);
  const weight = (c: DeckCard) => (c.category && nfm.categories[c.category]) || 0;
  return cards
    .filter((c) => !hidden.has(c.id))
    .map((c, n) => ({ c, n }))
    .sort((a, b) => weight(a.c) - weight(b.c) || a.n - b.n)
    .map((x) => x.c);
}

// ---------------------------------------------------------------- price line

/** The card's price readings as the points the shared sparkline wants, oldest first. */
export function deckHistory(card: Pick<DeckCard, 'hist' | 'asOf'>): Array<{ day: string; price: number; volume: number }> {
  const end = Date.parse(`${card.asOf}T00:00:00Z`);
  if (!Number.isFinite(end)) return [];
  return card.hist
    .map(([ago, price]) => ({ day: new Date(end - ago * 86400000).toISOString().slice(0, 10), price, volume: 0 }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** Days between the first and the last reading the line is drawn from. */
export function deckSpanDays(card: Pick<DeckCard, 'hist'>): number {
  return card.hist.length ? Math.max(...card.hist.map((h) => h[0])) : 0;
}

// ---------------------------------------------------------------- copy

export type DeckLang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';

export interface DeckCopy {
  nav: string;
  metaTitle: string;
  metaDesc: string;
  h1: string;
  next: string;
  save: string;
  saved: string;
  notForMe: string;
  details: string;
  position: (i: number, n: number) => string;
  chip: Record<DeckChipKind, (n: number) => string>;
  line: (days: number) => string;
  lineNote: string;
  swipe: string;
  keys: (next: string, save: string) => string;
  skipped: string;
  loading: string;
  emptyTitle: string;
  emptyBody: string;
  endTitle: string;
  endBody: string;
  again: string;
  seeTrending: string;
  seeWishlist: string;
}

const DECK_COPY: Record<DeckLang, DeckCopy> = {
  en: {
    nav: '',
    metaTitle: 'Surprise me: one AliExpress deal at a time | Shopli',
    metaDesc: 'Swipe through AliExpress deals one at a time, each picked from our own daily price and order records. Save what you like, skip what you do not.',
    h1: 'Surprise me',
    next: 'Next',
    save: 'Save',
    saved: 'Saved',
    notForMe: 'Not for me',
    details: 'Details and price history',
    position: (i, n) => `Deal ${i} of ${n}`,
    chip: {
      drop: (n) => `${n}% below its usual price`,
      sold: (n) => `${n} sold a day lately`,
      rated: (n) => `${n}% positive buyer feedback`,
    },
    line: (d) => `Price over the last ${d} days`,
    lineNote: 'Price we record daily',
    swipe: 'Swipe to see the next deal, or use the buttons.',
    keys: (next, save) => `Keyboard: ${next} next, ${save} save, X not for me.`,
    skipped: 'Got it. Fewer like this.',
    loading: 'Loading deals',
    emptyTitle: 'No deals to show right now',
    emptyBody: 'The deck is built from our daily records. Check back after the next update.',
    endTitle: 'You have seen the whole deck',
    endBody: 'Shuffle for a new order, or see what is trending.',
    again: 'Shuffle again',
    seeTrending: 'See trending',
    seeWishlist: 'Open your saved list',
  },
  he: {
    nav: '',
    metaTitle: 'הפתיעו אותי: דיל אחד בכל פעם מאליאקספרס | שופלי',
    metaDesc: 'דפדפו בדילים מאליאקספרס אחד אחד, כל דיל נבחר מהתיעוד היומי שלנו של מחירים והזמנות. שמרו מה שאהבתם ודלגו על השאר.',
    h1: 'הפתיעו אותי',
    next: 'הבא',
    save: 'שמירה',
    saved: 'נשמר',
    notForMe: 'לא בשבילי',
    details: 'פרטים והיסטוריית מחיר',
    position: (i, n) => `דיל ${i} מתוך ${n}`,
    chip: {
      drop: (n) => `${n}% מתחת למחיר הרגיל שלו`,
      sold: (n) => `${n} נמכרים ביום בזמן האחרון`,
      rated: (n) => `${n}% משוב חיובי מקונים`,
    },
    line: (d) => `המחיר ב-${d} הימים האחרונים`,
    lineNote: 'מחיר שאנחנו מתעדים כל יום',
    swipe: 'החליקו כדי לראות את הדיל הבא, או השתמשו בכפתורים.',
    keys: (next, save) => `מקלדת: ${next} הבא, ${save} שמירה, X לא בשבילי.`,
    skipped: 'הבנו. נציג פחות כאלה.',
    loading: 'טוענים דילים',
    emptyTitle: 'אין דילים להצגה כרגע',
    emptyBody: 'החפיסה נבנית מהתיעוד היומי שלנו. חזרו אחרי העדכון הבא.',
    endTitle: 'עברתם על כל החפיסה',
    endBody: 'ערבבו לסדר חדש, או ראו מה בטרנד.',
    again: 'ערבוב מחדש',
    seeTrending: 'לטרנדים',
    seeWishlist: 'לרשימה השמורה',
  },
  fr: {
    nav: '',
    metaTitle: 'Surprenez-moi : une offre AliExpress à la fois | Shopli',
    metaDesc: 'Faites défiler les offres AliExpress une par une, chacune choisie dans nos relevés quotidiens de prix et de commandes. Gardez ce qui vous plaît, passez le reste.',
    h1: 'Surprenez-moi',
    next: 'Suivante',
    save: 'Enregistrer',
    saved: 'Enregistrée',
    notForMe: 'Pas pour moi',
    details: 'Détails et historique des prix',
    position: (i, n) => `Offre ${i} sur ${n}`,
    chip: {
      drop: (n) => `${n} % sous son prix habituel`,
      sold: (n) => `${n} vendus par jour récemment`,
      rated: (n) => `${n} % d’avis positifs d’acheteurs`,
    },
    line: (d) => `Prix sur les ${d} derniers jours`,
    lineNote: 'Prix relevé chaque jour',
    swipe: 'Balayez pour voir l’offre suivante, ou utilisez les boutons.',
    keys: (next, save) => `Clavier : ${next} suivante, ${save} enregistrer, X pas pour moi.`,
    skipped: 'Compris. Moins de produits comme celui-ci.',
    loading: 'Chargement des offres',
    emptyTitle: 'Aucune offre à montrer pour le moment',
    emptyBody: 'Le paquet est construit à partir de nos relevés quotidiens. Revenez après la prochaine mise à jour.',
    endTitle: 'Vous avez vu tout le paquet',
    endBody: 'Mélangez pour un nouvel ordre, ou voyez ce qui est tendance.',
    again: 'Mélanger à nouveau',
    seeTrending: 'Voir les tendances',
    seeWishlist: 'Ouvrir votre liste',
  },
  de: {
    nav: '',
    metaTitle: 'Überrasch mich: ein AliExpress-Angebot nach dem anderen | Shopli',
    metaDesc: 'Wische dich Angebot für Angebot durch AliExpress, jedes ausgewählt aus unseren täglichen Preis- und Bestelldaten. Speichere, was dir gefällt, und überspringe den Rest.',
    h1: 'Überrasch mich',
    next: 'Weiter',
    save: 'Speichern',
    saved: 'Gespeichert',
    notForMe: 'Nicht für mich',
    details: 'Details und Preisverlauf',
    position: (i, n) => `Angebot ${i} von ${n}`,
    chip: {
      drop: (n) => `${n} % unter dem üblichen Preis`,
      sold: (n) => `zuletzt ${n} Verkäufe pro Tag`,
      rated: (n) => `${n} % positive Käuferbewertungen`,
    },
    line: (d) => `Preis der letzten ${d} Tage`,
    lineNote: 'Täglich erfasster Preis',
    swipe: 'Wische für das nächste Angebot oder nutze die Schaltflächen.',
    keys: (next, save) => `Tastatur: ${next} weiter, ${save} speichern, X nicht für mich.`,
    skipped: 'Verstanden. Weniger davon.',
    loading: 'Angebote werden geladen',
    emptyTitle: 'Gerade keine Angebote zu zeigen',
    emptyBody: 'Der Stapel entsteht aus unseren täglichen Daten. Schau nach dem nächsten Update wieder vorbei.',
    endTitle: 'Du hast den ganzen Stapel gesehen',
    endBody: 'Mische neu oder sieh dir die Trends an.',
    again: 'Neu mischen',
    seeTrending: 'Trends ansehen',
    seeWishlist: 'Gespeicherte Liste öffnen',
  },
  es: {
    nav: '',
    metaTitle: 'Sorpréndeme: una oferta de AliExpress cada vez | Shopli',
    metaDesc: 'Pasa por las ofertas de AliExpress de una en una, cada una elegida de nuestros registros diarios de precios y pedidos. Guarda lo que te guste y salta el resto.',
    h1: 'Sorpréndeme',
    next: 'Siguiente',
    save: 'Guardar',
    saved: 'Guardada',
    notForMe: 'No es para mí',
    details: 'Detalles e historial de precios',
    position: (i, n) => `Oferta ${i} de ${n}`,
    chip: {
      drop: (n) => `${n}% por debajo de su precio habitual`,
      sold: (n) => `${n} vendidos al día últimamente`,
      rated: (n) => `${n}% de opiniones positivas de compradores`,
    },
    line: (d) => `Precio en los últimos ${d} días`,
    lineNote: 'Precio que registramos cada día',
    swipe: 'Desliza para ver la siguiente oferta o usa los botones.',
    keys: (next, save) => `Teclado: ${next} siguiente, ${save} guardar, X no es para mí.`,
    skipped: 'Entendido. Te mostraremos menos como este.',
    loading: 'Cargando ofertas',
    emptyTitle: 'No hay ofertas que mostrar ahora',
    emptyBody: 'La baraja se construye con nuestros registros diarios. Vuelve tras la próxima actualización.',
    endTitle: 'Has visto toda la baraja',
    endBody: 'Baraja de nuevo para otro orden, o mira lo que es tendencia.',
    again: 'Barajar otra vez',
    seeTrending: 'Ver tendencias',
    seeWishlist: 'Abrir tu lista guardada',
  },
  it: {
    nav: '',
    metaTitle: 'Sorprendimi: un’offerta AliExpress alla volta | Shopli',
    metaDesc: 'Scorri le offerte AliExpress una alla volta, ognuna scelta dai nostri rilevamenti giornalieri di prezzi e ordini. Salva ciò che ti piace e salta il resto.',
    h1: 'Sorprendimi',
    next: 'Avanti',
    save: 'Salva',
    saved: 'Salvata',
    notForMe: 'Non fa per me',
    details: 'Dettagli e storico prezzi',
    position: (i, n) => `Offerta ${i} di ${n}`,
    chip: {
      drop: (n) => `${n}% sotto il suo prezzo abituale`,
      sold: (n) => `${n} venduti al giorno di recente`,
      rated: (n) => `${n}% di feedback positivi dagli acquirenti`,
    },
    line: (d) => `Prezzo negli ultimi ${d} giorni`,
    lineNote: 'Prezzo che rileviamo ogni giorno',
    swipe: 'Scorri per vedere l’offerta successiva o usa i pulsanti.',
    keys: (next, save) => `Tastiera: ${next} avanti, ${save} salva, X non fa per me.`,
    skipped: 'Capito. Te ne mostreremo meno di così.',
    loading: 'Caricamento delle offerte',
    emptyTitle: 'Nessuna offerta da mostrare ora',
    emptyBody: 'Il mazzo nasce dai nostri rilevamenti giornalieri. Torna dopo il prossimo aggiornamento.',
    endTitle: 'Hai visto tutto il mazzo',
    endBody: 'Rimescola per un nuovo ordine, o guarda cosa va di moda.',
    again: 'Rimescola',
    seeTrending: 'Vedi le tendenze',
    seeWishlist: 'Apri la tua lista',
  },
  ru: {
    nav: '',
    metaTitle: 'Удиви меня: одно предложение AliExpress за раз | Shopli',
    metaDesc: 'Листайте предложения AliExpress по одному, каждое отобрано по нашим ежедневным записям цен и заказов. Сохраняйте понравившееся и пропускайте остальное.',
    h1: 'Удиви меня',
    next: 'Дальше',
    save: 'Сохранить',
    saved: 'Сохранено',
    notForMe: 'Не для меня',
    details: 'Подробности и история цены',
    position: (i, n) => `Предложение ${i} из ${n}`,
    chip: {
      drop: (n) => `на ${n}% ниже обычной цены`,
      sold: (n) => `в последнее время ${n} ${ruSales(n)} в день`,
      rated: (n) => `${n}% положительных отзывов покупателей`,
    },
    line: (d) => `Цена за последние ${d} дн.`,
    lineNote: 'Цена, которую мы записываем каждый день',
    swipe: 'Смахните, чтобы увидеть следующее предложение, или нажмите кнопки.',
    keys: (next, save) => `Клавиатура: ${next} дальше, ${save} сохранить, X не для меня.`,
    skipped: 'Понятно. Таких будет меньше.',
    loading: 'Загружаем предложения',
    emptyTitle: 'Пока нечего показать',
    emptyBody: 'Колода собирается из наших ежедневных записей. Загляните после следующего обновления.',
    endTitle: 'Вы просмотрели всю колоду',
    endBody: 'Перемешайте для нового порядка или посмотрите, что в тренде.',
    again: 'Перемешать снова',
    seeTrending: 'К трендам',
    seeWishlist: 'Открыть сохранённое',
  },
};

export const DECK_LANGS = Object.keys(DECK_COPY) as DeckLang[];

export function deckCopy(lang: string | undefined): DeckCopy {
  const c = DECK_COPY[(lang as DeckLang) in DECK_COPY ? (lang as DeckLang) : 'en'];
  return { ...c, nav: deckNavLabel(lang) };
}
