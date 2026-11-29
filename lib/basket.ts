// Wishlist basket: the saved list turned into one AliExpress order.
//
// AliExpress has no link or API call that puts several items in a shopper's
// cart, so the basket walks the shopper through the list one item at a time:
// each step opens one item, they add it to their AliExpress cart, and they pay
// once there. Pure helpers live here so the flow is unit-tested without React.

import { GO_PATH, outHref } from './out-link';

export interface BasketItem {
  id: string;
  title: string;
  price: number;
  currency?: string | null;
  affiliateLink?: string | null;
  freeShipping?: boolean;
}

const PROMOTION_LINK_RE = /^https:\/\/s\.click\.aliexpress\.com\//i;
const PRODUCT_ID_RE = /^\d{10,20}$/;

/** Outbound href for one saved item. A saved promotion link is used as is;
 *  anything else (no link, or a plain item page that earns nothing) goes
 *  through /api/go?id=, which asks AliExpress for a fresh promotion link. */
export function basketHref(item: Pick<BasketItem, 'id' | 'affiliateLink'>): string | null {
  const link = (item.affiliateLink || '').trim();
  if (PROMOTION_LINK_RE.test(link)) return outHref(link);
  if (PRODUCT_ID_RE.test(item.id)) return `${GO_PATH}?id=${item.id}`;
  return null;
}

/** Items the basket can open, in the order given. */
export function buyableItems<T extends BasketItem>(items: T[]): T[] {
  return items.filter((i) => i && basketHref(i) != null);
}

/** Items priced in the page's currency. An item saved before currency was
 *  recorded is taken to be in the page's currency, which is how the grid
 *  already shows it. */
export function sameCurrency<T extends BasketItem>(items: T[], currency: string): T[] {
  return items.filter((i) => !i.currency || i.currency === currency);
}

export function basketTotal(items: BasketItem[]): number {
  const sum = items.reduce((s, i) => s + (Number.isFinite(i.price) && i.price > 0 ? i.price : 0), 0);
  return Math.round(sum * 100) / 100;
}

/** Index of the first item not yet opened, or -1 when every item is open. */
export function nextStep(items: Pick<BasketItem, 'id'>[], opened: ReadonlySet<string>): number {
  return items.findIndex((i) => !opened.has(i.id));
}

export type BasketLang = 'he' | 'en' | 'fr' | 'de' | 'es' | 'it' | 'ru';

export interface BasketCopy {
  heading: string;
  total: (count: number, amount: string) => string;
  how: string;
  open: (step: number, count: number) => string;
  done: (count: number) => string;
  restart: string;
  buyOne: string;
  opened: string;
  mixed: (count: number) => string;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export const BASKET_COPY: Record<BasketLang, BasketCopy> = {
  he: {
    heading: 'קנו את כל הרשימה באליאקספרס',
    total: (n, a) => `${n} ${plural(n, 'מוצר', 'מוצרים')}, ${a} בסך הכול`,
    how: 'באליאקספרס אי אפשר להוסיף כמה מוצרים בלחיצה אחת. פתחו כל מוצר, הוסיפו אותו לעגלה, ושלמו פעם אחת בעגלה של אליאקספרס.',
    open: (s, n) => `פתחו מוצר ${s} מתוך ${n}`,
    done: (n) => `פתחתם את כל ${n} המוצרים. עכשיו אפשר לשלם פעם אחת בעגלה של אליאקספרס.`,
    restart: 'להתחיל מחדש',
    buyOne: 'לקנייה באליאקספרס',
    opened: 'נפתח',
    mixed: (n) => `${n} ${plural(n, 'מוצר נשמר', 'מוצרים נשמרו')} במטבע אחר ולא ${plural(n, 'נכלל', 'נכללו')} בסכום.`,
  },
  en: {
    heading: 'Buy your whole list on AliExpress',
    total: (n, a) => `${n} ${plural(n, 'item', 'items')}, ${a} in total`,
    how: 'AliExpress cannot take several items in one click. Open each one, add it to your cart, and pay once in your AliExpress cart.',
    open: (s, n) => `Open item ${s} of ${n}`,
    done: (n) => `All ${n} items are open. You can now pay once in your AliExpress cart.`,
    restart: 'Start again',
    buyOne: 'Buy on AliExpress',
    opened: 'Opened',
    mixed: (n) => `${n} saved ${plural(n, 'item is', 'items are')} in another currency and ${plural(n, 'is', 'are')} not in the total.`,
  },
  fr: {
    heading: 'Achetez toute votre liste sur AliExpress',
    total: (n, a) => `${n} ${plural(n, 'article', 'articles')}, ${a} au total`,
    how: "AliExpress ne permet pas d'ajouter plusieurs articles en un clic. Ouvrez chaque article, ajoutez-le au panier, puis payez une seule fois dans votre panier AliExpress.",
    open: (s, n) => `Ouvrir l'article ${s} sur ${n}`,
    done: (n) => `Les ${n} articles sont ouverts. Vous pouvez payer une seule fois dans votre panier AliExpress.`,
    restart: 'Recommencer',
    buyOne: 'Acheter sur AliExpress',
    opened: 'Ouvert',
    mixed: (n) => `${n} ${plural(n, 'article enregistré est', 'articles enregistrés sont')} dans une autre devise et hors du total.`,
  },
  de: {
    heading: 'Kaufen Sie Ihre ganze Liste bei AliExpress',
    total: (n, a) => `${n} ${plural(n, 'Artikel', 'Artikel')}, zusammen ${a}`,
    how: 'Bei AliExpress lassen sich nicht mehrere Artikel mit einem Klick hinzufügen. Öffnen Sie jeden Artikel, legen Sie ihn in den Warenkorb und bezahlen Sie einmal im AliExpress-Warenkorb.',
    open: (s, n) => `Artikel ${s} von ${n} öffnen`,
    done: (n) => `Alle ${n} Artikel sind geöffnet. Sie können jetzt einmal im AliExpress-Warenkorb bezahlen.`,
    restart: 'Neu beginnen',
    buyOne: 'Bei AliExpress kaufen',
    opened: 'Geöffnet',
    mixed: (n) => `${n} gespeicherte ${plural(n, 'Artikel ist', 'Artikel sind')} in einer anderen Währung und nicht in der Summe.`,
  },
  es: {
    heading: 'Compra toda tu lista en AliExpress',
    total: (n, a) => `${n} ${plural(n, 'artículo', 'artículos')}, ${a} en total`,
    how: 'AliExpress no permite añadir varios artículos con un clic. Abre cada uno, añádelo al carrito y paga una sola vez en tu carrito de AliExpress.',
    open: (s, n) => `Abrir el artículo ${s} de ${n}`,
    done: (n) => `Los ${n} artículos están abiertos. Ya puedes pagar una sola vez en tu carrito de AliExpress.`,
    restart: 'Empezar de nuevo',
    buyOne: 'Comprar en AliExpress',
    opened: 'Abierto',
    mixed: (n) => `${n} ${plural(n, 'artículo guardado está', 'artículos guardados están')} en otra moneda y fuera del total.`,
  },
  it: {
    heading: "Compra tutta la tua lista su AliExpress",
    total: (n, a) => `${n} ${plural(n, 'articolo', 'articoli')}, ${a} in totale`,
    how: 'Su AliExpress non si possono aggiungere più articoli con un clic. Apri ogni articolo, aggiungilo al carrello e paga una sola volta nel carrello di AliExpress.',
    open: (s, n) => `Apri l'articolo ${s} di ${n}`,
    done: (n) => `Tutti i ${n} articoli sono aperti. Ora puoi pagare una sola volta nel carrello di AliExpress.`,
    restart: 'Ricomincia',
    buyOne: 'Compra su AliExpress',
    opened: 'Aperto',
    mixed: (n) => `${n} ${plural(n, 'articolo salvato è', 'articoli salvati sono')} in un'altra valuta e fuori dal totale.`,
  },
  ru: {
    heading: 'Купите весь список на AliExpress',
    total: (n, a) => `Товаров: ${n}, всего ${a}`,
    how: 'На AliExpress нельзя добавить несколько товаров одним нажатием. Откройте каждый товар, добавьте его в корзину и оплатите всё один раз в корзине AliExpress.',
    open: (s, n) => `Открыть товар ${s} из ${n}`,
    done: (n) => `Все товары открыты (${n}). Теперь можно оплатить всё один раз в корзине AliExpress.`,
    restart: 'Начать заново',
    buyOne: 'Купить на AliExpress',
    opened: 'Открыт',
    mixed: (n) => `Сохранённые товары в другой валюте (${n}) не вошли в сумму.`,
  },
};

export function basketCopy(lang: string | undefined): BasketCopy {
  return BASKET_COPY[(lang as BasketLang) in BASKET_COPY ? (lang as BasketLang) : 'en'];
}
