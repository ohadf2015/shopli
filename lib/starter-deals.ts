import { exploreCopy, type ExploreCard } from './explore-strip';

/**
 * Today's picks for a page that has nothing of the visitor's own to show yet
 * (an empty wishlist, an empty compare tray), so the page offers somewhere to
 * go instead of a dead end. The numbers are the pick's own, computed in
 * lib/picks.ts from the daily price and order records.
 */

export interface StarterPick {
  productId: string;
  title: string;
  imageUrl?: string;
  price: number;
  reason: 'surging' | 'price_drop' | 'bestseller';
  dropPct?: number;
  recentPerDay?: number;
  priceMedian?: number | null;
}

const COPY: Record<string, { heading: string; sub: string; note: string }> = {
  en: { heading: "Start with today's picks", sub: 'Real price drops and fast sellers, from our daily records.', note: 'Prices are from our daily records; the product page shows the price on AliExpress when you open it.' },
  he: { heading: 'מתחילים מהמומלצים של היום', sub: 'ירידות מחיר אמיתיות ומוצרים שנמכרים מהר, מתוך הרישום היומי שלנו.', note: 'המחירים מהרישום היומי שלנו. בעמוד המוצר מופיע המחיר באליאקספרס ברגע שפותחים אותו.' },
  fr: { heading: 'Commencez par les sélections du jour', sub: 'Vraies baisses de prix et produits qui se vendent vite, d’après nos relevés quotidiens.', note: 'Les prix viennent de nos relevés quotidiens ; la page produit affiche le prix sur AliExpress à l’ouverture.' },
  de: { heading: 'Starte mit den Tipps von heute', sub: 'Echte Preissenkungen und schnelle Verkäufer, aus unseren täglichen Aufzeichnungen.', note: 'Die Preise stammen aus unseren täglichen Aufzeichnungen; die Produktseite zeigt den AliExpress-Preis beim Öffnen.' },
  es: { heading: 'Empieza por lo de hoy', sub: 'Bajadas de precio reales y productos que se venden rápido, según nuestros registros diarios.', note: 'Los precios vienen de nuestros registros diarios; la página del producto muestra el precio en AliExpress al abrirla.' },
  it: { heading: 'Parti dai consigliati di oggi', sub: 'Veri cali di prezzo e prodotti che si vendono in fretta, dai nostri rilevamenti quotidiani.', note: 'I prezzi vengono dai nostri rilevamenti quotidiani; la pagina del prodotto mostra il prezzo su AliExpress all’apertura.' },
  ru: { heading: 'Начните с подборки на сегодня', sub: 'Настоящие снижения цен и быстро продающиеся товары по нашим ежедневным записям.', note: 'Цены взяты из наших ежедневных записей; на странице товара показана цена на AliExpress в момент открытия.' },
};

export const starterCopy = (lang: string) => COPY[lang] || COPY.en;

/** Drops first (best first), then the rest in the order the picks API ranked them. */
export function starterCards(picks: StarterPick[], lang: string, size = 4): ExploreCard[] {
  const c = exploreCopy(lang);
  const locale = lang === 'he' ? 'he-IL' : lang;
  const usable = picks.filter((p) => p && p.productId && p.title && p.imageUrl && p.price > 0);
  const isDrop = (p: StarterPick) => p.reason === 'price_drop' && Math.round(p.dropPct || 0) > 0;
  const ordered = [...usable.filter(isDrop), ...usable.filter((p) => !isDrop(p))].slice(0, size);
  return ordered.map((p): ExploreCard => {
    const base = { productId: String(p.productId), title: p.title, imageUrl: p.imageUrl as string, price: p.price };
    if (isDrop(p)) {
      return { ...base, why: '', badge: `−${Math.round(p.dropPct as number)}%`, tone: 'drop', stars: 0, ...(p.priceMedian ? { usual: p.priceMedian } : {}) };
    }
    const perDay = Math.round(p.recentPerDay || 0);
    return { ...base, why: perDay > 0 ? c.sold(perDay.toLocaleString(locale)) : '', badge: '', tone: 'hot', stars: 0 };
  });
}

const TREND: Record<string, { heading: string; all: string }> = {
  en: { heading: 'Rising fast right now', all: 'See everything trending' },
  he: { heading: 'מוצרים שעולים עכשיו', all: 'לכל המוצרים הטרנדיים' },
  fr: { heading: 'En forte hausse en ce moment', all: 'Voir toutes les tendances' },
  de: { heading: 'Gerade stark im Kommen', all: 'Alle Trends ansehen' },
  es: { heading: 'Subiendo con fuerza ahora', all: 'Ver todas las tendencias' },
  it: { heading: 'In forte crescita ora', all: 'Vedi tutte le tendenze' },
  ru: { heading: 'Быстро набирают популярность', all: 'Все тренды' },
};

/** Copy for the trend hub while no trend pages have been built for the region. */
export const trendFallbackCopy = (lang: string) => TREND[lang] || TREND.en;
