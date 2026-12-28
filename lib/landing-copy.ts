/** Short words shared by the shopping pages: the chips in the hero, the stickers on the cards and the folded notes. */
import type { PickReasonKind } from './mood-facts';
import { DUTY_FREE_THRESHOLD_USD } from './landed-cost';

export type LandingLang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';

export interface LandingCopy {
  picks: (n: number) => string;
  pieces: (n: number) => string;
  range: (min: string, max: string) => string;
  setFrom: (price: string) => string;
  orders: (n: string) => string;
  commission: string;
  stickers: Record<PickReasonKind, string>;
  about: string;
  readMore: string;
  method: string;
}

export const LANDING_COPY: Record<LandingLang, LandingCopy> = {
  en: {
    picks: (n) => `${n} picks`,
    pieces: (n) => `${n} pieces`,
    range: (min, max) => `${min} to ${max}`,
    setFrom: (p) => `The set from ${p}`,
    orders: (n) => `${n} orders`,
    commission: 'Prices from AliExpress. We may earn a commission.',
    stickers: { 'top-rated': 'Highest rated', 'most-ordered': 'Most ordered', cheapest: 'Lowest price' },
    about: 'About these picks',
    readMore: 'Read more',
    method: 'We rank live AliExpress listings by rating and orders, and drop those under 90% positive feedback or 100 orders when there is something better.',
  },
  he: {
    picks: (n) => `${n} מוצרים`,
    pieces: (n) => `${n} פריטים`,
    range: (min, max) => `${min} עד ${max}`,
    setFrom: (p) => `כל הסט החל מ-${p}`,
    orders: (n) => `${n} הזמנות`,
    commission: 'המחירים מאליאקספרס. ייתכן שנקבל עמלה.',
    stickers: { 'top-rated': 'הדירוג הכי גבוה', 'most-ordered': 'הכי נמכר', cheapest: 'הכי זול' },
    about: 'על הבחירות כאן',
    readMore: 'עוד פרטים',
    method: 'אנחנו ממיינים מוצרים מאליאקספרס לפי דירוג וכמות הזמנות, ומורידים מוצרים עם פחות מ-90% משוב חיובי או פחות מ-100 הזמנות כשיש טובים מהם.',
  },
  fr: {
    picks: (n) => `${n} articles`,
    pieces: (n) => `${n} pièces`,
    range: (min, max) => `de ${min} à ${max}`,
    setFrom: (p) => `L’ensemble dès ${p}`,
    orders: (n) => `${n} commandes`,
    commission: 'Prix AliExpress. Nous pouvons toucher une commission.',
    stickers: { 'top-rated': 'Le mieux noté', 'most-ordered': 'Le plus commandé', cheapest: 'Le moins cher' },
    about: 'À propos de cette sélection',
    readMore: 'Lire la suite',
    method: 'Nous classons les annonces AliExpress selon la note et les commandes, et nous écartons celles sous 90 % d’avis positifs ou 100 commandes quand il existe mieux.',
  },
  de: {
    picks: (n) => `${n} Artikel`,
    pieces: (n) => `${n} Teile`,
    range: (min, max) => `${min} bis ${max}`,
    setFrom: (p) => `Das Set ab ${p}`,
    orders: (n) => `${n} Bestellungen`,
    commission: 'Preise von AliExpress. Wir erhalten eventuell eine Provision.',
    stickers: { 'top-rated': 'Bestbewertet', 'most-ordered': 'Meistbestellt', cheapest: 'Am günstigsten' },
    about: 'Über diese Auswahl',
    readMore: 'Mehr lesen',
    method: 'Wir sortieren aktuelle AliExpress-Angebote nach Bewertung und Bestellungen und lassen solche unter 90 % positiver Bewertungen oder 100 Bestellungen weg, wenn es Besseres gibt.',
  },
  es: {
    picks: (n) => `${n} productos`,
    pieces: (n) => `${n} piezas`,
    range: (min, max) => `de ${min} a ${max}`,
    setFrom: (p) => `El conjunto desde ${p}`,
    orders: (n) => `${n} pedidos`,
    commission: 'Precios de AliExpress. Podemos ganar una comisión.',
    stickers: { 'top-rated': 'Mejor valorado', 'most-ordered': 'Más pedido', cheapest: 'Más barato' },
    about: 'Sobre esta selección',
    readMore: 'Leer más',
    method: 'Ordenamos los anuncios de AliExpress por valoración y pedidos, y quitamos los que tienen menos del 90 % de valoraciones positivas o 100 pedidos cuando hay algo mejor.',
  },
  it: {
    picks: (n) => `${n} prodotti`,
    pieces: (n) => `${n} pezzi`,
    range: (min, max) => `da ${min} a ${max}`,
    setFrom: (p) => `Il set da ${p}`,
    orders: (n) => `${n} ordini`,
    commission: 'Prezzi di AliExpress. Possiamo ricevere una commissione.',
    stickers: { 'top-rated': 'Il più votato', 'most-ordered': 'Il più ordinato', cheapest: 'Il più economico' },
    about: 'Su questa selezione',
    readMore: 'Leggi tutto',
    method: 'Ordiniamo le inserzioni AliExpress per voto e ordini, e togliamo quelle sotto il 90% di feedback positivi o 100 ordini quando c’è di meglio.',
  },
  ru: {
    picks: (n) => `Товаров: ${n}`,
    pieces: (n) => `Предметов: ${n}`,
    range: (min, max) => `от ${min} до ${max}`,
    setFrom: (p) => `Набор от ${p}`,
    orders: (n) => `Заказов: ${n}`,
    commission: 'Цены с AliExpress. Мы можем получить комиссию.',
    stickers: { 'top-rated': 'Лучшая оценка', 'most-ordered': 'Чаще заказывают', cheapest: 'Дешевле всех' },
    about: 'Об этой подборке',
    readMore: 'Подробнее',
    method: 'Мы сортируем товары AliExpress по оценке и числу заказов и убираем те, у которых меньше 90% положительных отзывов или 100 заказов, если есть лучше.',
  },
};

export const landingCopy = (lang?: string): LandingCopy => LANDING_COPY[(lang || 'en') as LandingLang] ?? LANDING_COPY.en;

/** Israel's import rule, said once at the top of a page instead of on every card. It names the order, because the limit is on the whole parcel. */
export const dutyFreeLine = (region: string): string | null =>
  region === 'il' ? `הזמנה עד $${DUTY_FREE_THRESHOLD_USD} פטורה ממע״מ וממכס` : null;
