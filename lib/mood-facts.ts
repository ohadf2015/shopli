/**
 * Facts for a mood board page, computed from the live picks the page shows.
 *
 * A board's hand-written copy used to carry its prices too ("Under €30",
 * "Complete look: ~€25-40"), typed once in euros and shown in every region,
 * so the US page priced a costume in euros and none of it moved with the
 * listings. Here the name stays hand-written and every number comes from the
 * products on the page.
 */

export interface KitProduct {
  id: string;
  title: string;
  price: number;
  rating?: number; // 0-100, AliExpress positive-feedback rate
  reviewCount?: number;
  volume?: number; // lifetime orders
}

export interface KitSlot {
  caption: string;
  products: KitProduct[];
}

export interface KitFacts {
  /** Slots that have at least one priced listing. */
  pieces: number;
  /** Sum of each slot's first listing, the one the page leads with. */
  pickTotal: number;
  /** Sum of each slot's cheapest listing. */
  cheapestTotal: number;
  /** Orders across every listing shown. */
  totalOrders: number;
}

const priced = (p: KitProduct) => !!p?.id && Number.isFinite(p.price) && p.price > 0;

export function kitFacts(slots: KitSlot[]): KitFacts | null {
  const filled = slots.map((s) => (s.products || []).filter(priced)).filter((list) => list.length > 0);
  // Fewer than three pieces is not a kit worth summing up.
  if (filled.length < 3) return null;
  const seen = new Set<string>();
  let totalOrders = 0;
  for (const list of filled) {
    for (const p of list) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      totalOrders += p.volume || 0;
    }
  }
  return {
    pieces: filled.length,
    pickTotal: round2(filled.reduce((s, list) => s + list[0].price, 0)),
    cheapestTotal: round2(filled.reduce((s, list) => s + Math.min(...list.map((p) => p.price)), 0)),
    totalOrders,
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export type PickReasonKind = 'most-ordered' | 'top-rated' | 'cheapest';

export interface PickReason {
  /** Every superlative that is literally true of the first listing among those shown. */
  kinds: PickReasonKind[];
  stars: string | null;
  orders: number;
  /** How many listings the claim is measured against. */
}

/** Why the slot's first listing leads: only claims the shown listings back up. */
export function pickReason(products: KitProduct[]): PickReason | null {
  const list = (products || []).filter(priced);
  if (list.length === 0) return null;
  const [lead] = list;
  const kinds: PickReasonKind[] = [];
  if (list.length > 1) {
    if (list.every((p) => (lead.volume || 0) >= (p.volume || 0)) && (lead.volume || 0) > 0) kinds.push('most-ordered');
    if (list.every((p) => (lead.rating || 0) >= (p.rating || 0)) && (lead.rating || 0) > 0) kinds.push('top-rated');
    if (list.every((p) => lead.price <= p.price)) kinds.push('cheapest');
  }
  return {
    kinds,
    stars: (lead.rating || 0) > 0 ? ((lead.rating || 0) / 20).toFixed(1) : null,
    orders: lead.volume || 0,
  };
}

type Lang = 'he' | 'en' | 'fr' | 'de' | 'es' | 'it' | 'ru';
const LANGS: Lang[] = ['he', 'en', 'fr', 'de', 'es', 'it', 'ru'];
const langOf = (lang: string): Lang => (LANGS.includes(lang as Lang) ? (lang as Lang) : 'en');
const num = (n: number, lang: Lang) => n.toLocaleString(lang === 'he' || lang === 'en' ? 'en-US' : lang);

/** Kit wording in the languages the regions use beyond English and Hebrew. */
const KIT_WORDS: Record<'fr' | 'de' | 'es' | 'it' | 'ru', {
  title: (name: string, pieces: number, from: string) => string;
  same: (pieces: number, total: string) => string;
  range: (pieces: number, pick: string, cheapest: string) => string;
  orders: (orders: string) => string;
}> = {
  fr: {
    title: (name, n, from) => `${name} : ${n} pièces dès ${from}`,
    same: (n, t) => `${n} pièces. Notre premier choix dans chaque catégorie est aussi le moins cher, et l’ensemble coûte ${t} aujourd’hui.`,
    range: (n, p, c) => `${n} pièces. Avec notre premier choix dans chaque catégorie, l’ensemble coûte ${p} aujourd’hui, ou ${c} si vous prenez l’option la moins chère partout.`,
    orders: (o) => `Les annonces de cette page cumulent ${o} commandes sur AliExpress.`,
  },
  de: {
    title: (name, n, from) => `${name}: ${n} Teile ab ${from}`,
    same: (n, t) => `${n} Teile. Unsere erste Wahl ist in jeder Kategorie auch die günstigste, und das Set kostet heute ${t}.`,
    range: (n, p, c) => `${n} Teile. Mit unserer ersten Wahl in jeder Kategorie kostet das Set heute ${p}, mit der jeweils günstigsten Option ${c}.`,
    orders: (o) => `Die Angebote auf dieser Seite haben zusammen ${o} Bestellungen auf AliExpress.`,
  },
  es: {
    title: (name, n, from) => `${name}: ${n} piezas desde ${from}`,
    same: (n, t) => `${n} piezas. Nuestra primera opción en cada apartado es también la más barata, y el conjunto cuesta hoy ${t}.`,
    range: (n, p, c) => `${n} piezas. Con nuestra primera opción en cada apartado el conjunto cuesta hoy ${p}, o ${c} si eliges la opción más barata en todos.`,
    orders: (o) => `Los anuncios de esta página suman ${o} pedidos en AliExpress.`,
  },
  it: {
    title: (name, n, from) => `${name}: ${n} pezzi da ${from}`,
    same: (n, t) => `${n} pezzi. La nostra prima scelta in ogni voce è anche la più economica, e il set oggi costa ${t}.`,
    range: (n, p, c) => `${n} pezzi. Con la nostra prima scelta in ogni voce il set oggi costa ${p}, oppure ${c} se prendi l’opzione più economica ovunque.`,
    orders: (o) => `Le inserzioni di questa pagina hanno in tutto ${o} ordini su AliExpress.`,
  },
  ru: {
    title: (name, n, from) => `${name}: ${n} предметов от ${from}`,
    same: (n, t) => `Предметов: ${n}. Наш первый выбор в каждом пункте оказался и самым дешёвым, и весь набор сегодня стоит ${t}.`,
    range: (n, p, c) => `Предметов: ${n}. С нашим первым выбором в каждом пункте набор сегодня стоит ${p}, а с самым дешёвым вариантом везде ${c}.`,
    orders: (o) => `У товаров на этой странице вместе ${o} заказов на AliExpress.`,
  },
};

/** Search title for a board, built from its live picks. */
export function moodTitle(name: string, lang: string, facts: KitFacts | null, money: (n: number) => string): string {
  if (!facts) return name;
  const l = langOf(lang);
  if (l === 'he') return `${name}: ${facts.pieces} פריטים, הסט החל מ-${money(facts.cheapestTotal)}`;
  if (l === 'en') return `${name}: ${facts.pieces}-Piece Set From ${money(facts.cheapestTotal)}`;
  return KIT_WORDS[l].title(name, facts.pieces, money(facts.cheapestTotal));
}

export function formatOrders(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(n);
}

/** Two sentences summing up the kit, in the board's language. */
export function kitSummary(lang: string, facts: KitFacts, money: (n: number) => string): string {
  const orders = facts.totalOrders.toLocaleString('en-US');
  const same = facts.pickTotal === facts.cheapestTotal;
  if (langOf(lang) === 'he') {
    const cost = same
      ? `${facts.pieces} פריטים. הבחירה הראשונה בכל פריט היא גם הזולה, והסט עולה היום ${money(facts.pickTotal)}.`
      : `${facts.pieces} פריטים. עם הבחירה הראשונה בכל פריט הסט עולה היום ${money(facts.pickTotal)}, ועם האפשרות הזולה בכל פריט ${money(facts.cheapestTotal)}.`;
    return facts.totalOrders > 0 ? `${cost} למוצרים בעמוד יש יחד ${orders} הזמנות באליאקספרס.` : cost;
  }
  const l = langOf(lang);
  if (l !== 'en') {
    const w = KIT_WORDS[l];
    const cost = same ? w.same(facts.pieces, money(facts.pickTotal)) : w.range(facts.pieces, money(facts.pickTotal), money(facts.cheapestTotal));
    return facts.totalOrders > 0 ? `${cost} ${w.orders(num(facts.totalOrders, l))}` : cost;
  }
  const cost = same
    ? `${facts.pieces} pieces. Our first pick in each slot is also the cheapest, and the set costs ${money(facts.pickTotal)} today.`
    : `${facts.pieces} pieces. With our first pick in each slot the set costs ${money(facts.pickTotal)} today, or ${money(facts.cheapestTotal)} if you take the cheapest option in every slot.`;
  return facts.totalOrders > 0 ? `${cost} The listings on this page have ${orders} orders between them on AliExpress.` : cost;
}
