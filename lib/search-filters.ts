export interface Filters {
  kind: string | null;
  /** Highest price to show. */
  under: number | null;
  /** Only products buyers rate 4.5 of 5 or better. */
  top: boolean;
}

export const NO_FILTERS: Filters = { kind: null, under: null, top: false };

interface Filterable {
  price: number;
  rating?: number;
  kind?: string;
}

export interface FilterChoices {
  kinds: string[];
  prices: number[];
  top: boolean;
}

const MAX_KINDS = 4;
/** 4.5 of 5, on AliExpress's 0-100 scale. */
const TOP_RATING = 90;
const ROUND = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000];

export function applyFilters<T extends Filterable>(products: T[], f: Filters): T[] {
  return products.filter((p) => (!f.kind || p.kind === f.kind) && (!f.under || (p.price > 0 && p.price <= f.under)) && (!f.top || (p.rating || 0) >= TOP_RATING));
}

/** Only choices that would leave some of these products and drop others. A choice in use stays. */
export function filterChoices(products: Filterable[], inUse: Filters): FilterChoices {
  const splits = (f: Partial<Filters>) => {
    const n = applyFilters(products, { ...NO_FILTERS, ...f }).length;
    return n > 0 && n < products.length;
  };
  const counts = new Map<string, number>();
  for (const p of products) if (p.kind) counts.set(p.kind, (counts.get(p.kind) || 0) + 1);
  const kinds = [...counts]
    .filter(([kind, n]) => n > 1 && splits({ kind }))
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_KINDS)
    .map(([kind]) => kind);
  const sorted = products.map((p) => p.price).filter((n) => n > 0).sort((a, b) => a - b);
  const near = [1 / 3, 2 / 3].map((share) => ROUND.find((n) => n >= (sorted[Math.floor(sorted.length * share)] ?? Infinity)));
  const prices = [...new Set(near.filter((n): n is number => n !== undefined && splits({ under: n })))];
  return {
    kinds: inUse.kind && !kinds.includes(inUse.kind) ? [inUse.kind, ...kinds] : kinds,
    prices: inUse.under && !prices.includes(inUse.under) ? [...prices, inUse.under].sort((a, b) => a - b) : prices,
    top: inUse.top || splits({ top: true }),
  };
}

export interface FilterCopy {
  label: string;
  under: string;
  top: string;
  shown: string;
  none: string;
  clear: string;
}

export const FILTER_COPY: Record<string, FilterCopy> = {
  en: { label: 'Show', under: 'Up to {p}', top: 'Rated 4.5 or more', shown: 'Showing {n} of {m}.', none: 'No result fits all of these filters.', clear: 'Clear filters' },
  he: { label: 'סינון', under: 'עד {p}', top: 'דירוג 4.5 ומעלה', shown: 'מוצגים {n} מתוך {m}.', none: 'אין תוצאה שמתאימה לכל הסינונים.', clear: 'ניקוי הסינון' },
  fr: { label: 'Afficher', under: 'Jusqu’à {p}', top: 'Notés 4,5 ou plus', shown: '{n} sur {m} affichés.', none: 'Aucun résultat ne correspond à tous ces filtres.', clear: 'Effacer les filtres' },
  de: { label: 'Anzeigen', under: 'Bis {p}', top: 'Ab 4,5 Sternen', shown: '{n} von {m} werden angezeigt.', none: 'Kein Ergebnis passt zu allen Filtern.', clear: 'Filter löschen' },
  es: { label: 'Mostrar', under: 'Hasta {p}', top: 'Valorados con 4,5 o más', shown: 'Se muestran {n} de {m}.', none: 'Ningún resultado cumple todos los filtros.', clear: 'Quitar filtros' },
  it: { label: 'Mostra', under: 'Fino a {p}', top: 'Voto 4,5 o più', shown: '{n} di {m} mostrati.', none: 'Nessun risultato soddisfa tutti i filtri.', clear: 'Togli i filtri' },
  ru: { label: 'Показать', under: 'До {p}', top: 'Рейтинг от 4,5', shown: 'Показано {n} из {m}.', none: 'Ни один товар не подходит под все фильтры.', clear: 'Сбросить фильтры' },
};
