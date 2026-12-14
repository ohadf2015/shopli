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
  of: number;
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
    of: list.length,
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
  pickStats: (stars: string | null, orders: string | null) => string;
  claims: Record<'most-ordered' | 'top-rated' | 'cheapest', string>;
  and: string;
  of: (list: string, n: number) => string;
}> = {
  fr: {
    title: (name, n, from) => `${name} : ${n} pièces dès ${from}`,
    same: (n, t) => `${n} pièces. Notre premier choix dans chaque catégorie est aussi le moins cher, et l’ensemble coûte ${t} aujourd’hui.`,
    range: (n, p, c) => `${n} pièces. Avec notre premier choix dans chaque catégorie, l’ensemble coûte ${p} aujourd’hui, ou ${c} si vous prenez l’option la moins chère partout.`,
    orders: (o) => `Les annonces de cette page cumulent ${o} commandes sur AliExpress.`,
    pickStats: (s, o) => [s && `est noté ${s} sur 5`, o && `compte ${o} commandes`].filter(Boolean).join(' et '),
    claims: { 'most-ordered': 'le plus commandé', 'top-rated': 'le mieux noté', cheapest: 'le moins cher' },
    and: ' et ',
    of: (list, n) => `${list} des ${n} options proposées ici`,
  },
  de: {
    title: (name, n, from) => `${name}: ${n} Teile ab ${from}`,
    same: (n, t) => `${n} Teile. Unsere erste Wahl ist in jeder Kategorie auch die günstigste, und das Set kostet heute ${t}.`,
    range: (n, p, c) => `${n} Teile. Mit unserer ersten Wahl in jeder Kategorie kostet das Set heute ${p}, mit der jeweils günstigsten Option ${c}.`,
    orders: (o) => `Die Angebote auf dieser Seite haben zusammen ${o} Bestellungen auf AliExpress.`,
    pickStats: (s, o) => [s && `hat ${s} von 5 Sternen`, o && `${o} Bestellungen`].filter(Boolean).join(' und '),
    claims: { 'most-ordered': 'die meistbestellte', 'top-rated': 'die bestbewertete', cheapest: 'die günstigste' },
    and: ' und ',
    of: (list, n) => `${list} der ${n} Optionen hier`,
  },
  es: {
    title: (name, n, from) => `${name}: ${n} piezas desde ${from}`,
    same: (n, t) => `${n} piezas. Nuestra primera opción en cada apartado es también la más barata, y el conjunto cuesta hoy ${t}.`,
    range: (n, p, c) => `${n} piezas. Con nuestra primera opción en cada apartado el conjunto cuesta hoy ${p}, o ${c} si eliges la opción más barata en todos.`,
    orders: (o) => `Los anuncios de esta página suman ${o} pedidos en AliExpress.`,
    pickStats: (s, o) => [s && `tiene una valoración de ${s} sobre 5`, o && `${o} pedidos`].filter(Boolean).join(' y '),
    claims: { 'most-ordered': 'la más pedida', 'top-rated': 'la mejor valorada', cheapest: 'la más barata' },
    and: ' y ',
    of: (list, n) => `${list} de las ${n} opciones de aquí`,
  },
  it: {
    title: (name, n, from) => `${name}: ${n} pezzi da ${from}`,
    same: (n, t) => `${n} pezzi. La nostra prima scelta in ogni voce è anche la più economica, e il set oggi costa ${t}.`,
    range: (n, p, c) => `${n} pezzi. Con la nostra prima scelta in ogni voce il set oggi costa ${p}, oppure ${c} se prendi l’opzione più economica ovunque.`,
    orders: (o) => `Le inserzioni di questa pagina hanno in tutto ${o} ordini su AliExpress.`,
    pickStats: (s, o) => [s && `ha un voto di ${s} su 5`, o && `${o} ordini`].filter(Boolean).join(' e '),
    claims: { 'most-ordered': 'la più ordinata', 'top-rated': 'la più votata', cheapest: 'la più economica' },
    and: ' e ',
    of: (list, n) => `${list} tra le ${n} opzioni qui`,
  },
  ru: {
    title: (name, n, from) => `${name}: ${n} предметов от ${from}`,
    same: (n, t) => `Предметов: ${n}. Наш первый выбор в каждом пункте оказался и самым дешёвым, и весь набор сегодня стоит ${t}.`,
    range: (n, p, c) => `Предметов: ${n}. С нашим первым выбором в каждом пункте набор сегодня стоит ${p}, а с самым дешёвым вариантом везде ${c}.`,
    orders: (o) => `У товаров на этой странице вместе ${o} заказов на AliExpress.`,
    pickStats: (s, o) => [s && `оценка ${s} из 5`, o && `заказов: ${o}`].filter(Boolean).join(', '),
    claims: { 'most-ordered': 'самый заказываемый', 'top-rated': 'с самой высокой оценкой', cheapest: 'самый дешёвый' },
    and: ' и ',
    of: (list, n) => `${list} из ${n} вариантов здесь`,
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

/** Short reason line shown under a slot's heading. */
export function reasonLine(lang: string, r: PickReason): string {
  if (langOf(lang) === 'he') {
    const stats = [
      r.stars && `דירוג ${r.stars} מתוך 5`,
      r.orders > 0 && `${r.orders.toLocaleString('en-US')} הזמנות`,
    ].filter(Boolean).join(', ');
    const claims = r.kinds.map((k) => ({ 'most-ordered': 'הכי נמכר', 'top-rated': 'עם הדירוג הכי גבוה', cheapest: 'הכי זול' })[k]);
    const lead = stats ? `הבחירה הראשונה: ${stats}.` : '';
    const tail = claims.length ? ` זה המוצר ${claims.join(' ו')} מבין ${r.of} האפשרויות כאן.` : '';
    return `${lead}${tail}`.trim();
  }
  const l = langOf(lang);
  if (l !== 'en') {
    const w = KIT_WORDS[l];
    const stats = w.pickStats(r.stars ? r.stars.replace('.', ',') : null, r.orders > 0 ? num(r.orders, l) : null);
    const claims = r.kinds.map((k) => w.claims[k]);
    const list = claims.length > 1 ? `${claims.slice(0, -1).join(', ')}${w.and}${claims[claims.length - 1]}` : claims[0];
    const first = { fr: 'Notre premier choix', de: 'Unsere erste Wahl', es: 'Nuestra primera opción', it: 'La nostra prima scelta', ru: 'Наш первый выбор' }[l];
    const is = { fr: 'est', de: 'ist', es: 'es', it: 'è', ru: '—' }[l];
    const it = { fr: 'C’est', de: 'Sie ist', es: 'Es', it: 'È', ru: 'Это' }[l];
    const lead = stats ? (l === 'ru' ? `${first}: ${stats}.` : `${first} ${stats}.`) : '';
    const tail = list ? (stats ? `${it} ${w.of(list, r.of)}.` : `${first} ${is} ${w.of(list, r.of)}.`) : '';
    return [lead, tail].filter(Boolean).join(' ');
  }
  const stats =
    r.stars && r.orders > 0
      ? `is rated ${r.stars} out of 5 with ${formatOrders(r.orders)} orders`
      : r.stars
        ? `is rated ${r.stars} out of 5`
        : r.orders > 0
          ? `has ${formatOrders(r.orders)} orders`
          : '';
  const claims = r.kinds.map((k) => ({ 'most-ordered': 'the most ordered', 'top-rated': 'the highest rated', cheapest: 'the cheapest' })[k]);
  const list = claims.length > 1 ? `${claims.slice(0, -1).join(', ')} and ${claims[claims.length - 1]}` : claims[0];
  if (!stats) return list ? `Our first pick is ${list} of the ${r.of} options here.` : '';
  return list ? `Our first pick ${stats}, ${list} of the ${r.of} options here.` : `Our first pick ${stats}.`;
}
