export type SortKey = 'default' | 'orders' | 'price' | 'rating';

interface Sortable {
  price?: number;
  volume?: number;
  rating?: number;
}

/**
 * Re-orders a copy of `products`. `default` keeps the server's ranking. Ties
 * keep their server order (Array.prototype.sort is stable), and products with
 * no price or no orders are never promoted by a missing value: a missing price
 * sorts last in "lowest price", a missing rating last in "top rated".
 */
export function sortProducts<T extends Sortable>(products: T[], key: SortKey): T[] {
  const list = [...products];
  if (key === 'orders') return list.sort((a, b) => (b.volume || 0) - (a.volume || 0));
  if (key === 'rating') return list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  if (key === 'price') {
    const p = (x: T) => (x.price && x.price > 0 ? x.price : Infinity);
    return list.sort((a, b) => p(a) - p(b));
  }
  return list;
}

export const SORT_LABELS: Record<string, { label: string; default: string; orders: string; price: string; rating: string }> = {
  en: { label: 'Sort by', default: 'Our picks', orders: 'Most ordered', price: 'Lowest price', rating: 'Top rated' },
  he: { label: 'מיון', default: 'הבחירות שלנו', orders: 'הכי הרבה הזמנות', price: 'המחיר הנמוך ביותר', rating: 'הדירוג הגבוה ביותר' },
  fr: { label: 'Trier par', default: 'Notre sélection', orders: 'Plus commandés', price: 'Prix croissant', rating: 'Mieux notés' },
  de: { label: 'Sortieren', default: 'Unsere Auswahl', orders: 'Meistbestellt', price: 'Niedrigster Preis', rating: 'Beste Bewertung' },
  es: { label: 'Ordenar', default: 'Nuestra selección', orders: 'Más pedidos', price: 'Precio más bajo', rating: 'Mejor valorados' },
  it: { label: 'Ordina', default: 'La nostra selezione', orders: 'Più ordinati', price: 'Prezzo più basso', rating: 'Più votati' },
  ru: { label: 'Сортировка', default: 'Наш выбор', orders: 'Больше заказов', price: 'Сначала дешёвые', rating: 'Лучший рейтинг' },
};
