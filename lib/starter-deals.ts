/**
 * Words for a page that has nothing of its own to show yet: an empty wishlist,
 * an empty compare tray, a trend hub without trend pages. The browser loads this
 * file; the products come from lib/starter-load.ts, which only the server may import.
 */

const COPY: Record<string, { heading: string; sub: string; note: string }> = {
  en: { heading: "Start with today's picks", sub: 'Chosen from the prices and order counts we record every day.', note: 'Prices can change, so check the price on AliExpress before you pay.' },
  he: { heading: 'מתחילים מהמומלצים של היום', sub: 'נבחרו לפי המחירים ומספרי ההזמנות שאנחנו רושמים כל יום.', note: 'המחירים עשויים להשתנות, אז כדאי לבדוק את המחיר באליאקספרס לפני התשלום.' },
  fr: { heading: 'Commencez par les sélections du jour', sub: 'Choisies d’après les prix et les commandes que nous relevons chaque jour.', note: 'Les prix peuvent changer : vérifiez le prix sur AliExpress avant de payer.' },
  de: { heading: 'Starte mit den Tipps von heute', sub: 'Ausgewählt nach den Preisen und Bestellzahlen, die wir jeden Tag erfassen.', note: 'Preise können sich ändern. Prüfe den Preis auf AliExpress, bevor du bezahlst.' },
  es: { heading: 'Empieza por lo de hoy', sub: 'Elegidos según los precios y los pedidos que registramos cada día.', note: 'Los precios pueden cambiar: comprueba el precio en AliExpress antes de pagar.' },
  it: { heading: 'Parti dai consigliati di oggi', sub: 'Scelti in base ai prezzi e agli ordini che registriamo ogni giorno.', note: 'I prezzi possono cambiare: controlla il prezzo su AliExpress prima di pagare.' },
  ru: { heading: 'Начните с подборки на сегодня', sub: 'Выбраны по ценам и числу заказов, которые мы записываем каждый день.', note: 'Цены могут измениться, поэтому проверьте цену на AliExpress перед оплатой.' },
};

export const starterCopy = (lang: string) => COPY[lang] || COPY.en;

/** What the trend hub lists while the region has no trend pages: rising products only, a mix of today's picks, or nothing. */
export type HubFallback = 'rising' | 'picks' | 'empty';

interface HubCopy {
  title: string;
  description: string;
  h1: string;
  intro: string;
}

const HUB: Record<string, { rising: HubCopy; picks: HubCopy; empty: string; all: string }> = {
  en: {
    rising: {
      title: 'Products Rising Fast on AliExpress',
      description: 'AliExpress products selling faster than they usually do, by our own daily order count, with the price of each one.',
      h1: 'Rising fast right now',
      intro: 'These products have sold faster in the last few days than they usually do, by our own daily order count.',
    },
    picks: {
      title: "Today's Picks on AliExpress",
      description: 'AliExpress products chosen from the prices and order counts we record every day.',
      h1: "Today's picks",
      intro: 'Chosen from the prices and order counts we record every day.',
    },
    empty: 'There is nothing to list here right now.',
    all: 'See the products selling most',
  },
  he: {
    rising: {
      title: 'מוצרים שעולים מהר באליאקספרס',
      description: 'מוצרים מאליאקספרס שנמכרים עכשיו מהר מהרגיל, לפי ספירת ההזמנות היומית שלנו, עם המחיר של כל אחד.',
      h1: 'מוצרים שעולים עכשיו',
      intro: 'המוצרים האלה נמכרו בימים האחרונים מהר מהרגיל, לפי ספירת ההזמנות היומית שלנו.',
    },
    picks: {
      title: 'המומלצים של היום באליאקספרס',
      description: 'מוצרים מאליאקספרס שנבחרו לפי המחירים ומספרי ההזמנות שאנחנו רושמים כל יום.',
      h1: 'המומלצים של היום',
      intro: 'נבחרו לפי המחירים ומספרי ההזמנות שאנחנו רושמים כל יום.',
    },
    empty: 'אין כרגע מוצרים להציג כאן.',
    all: 'למוצרים הנמכרים ביותר',
  },
  fr: {
    rising: {
      title: 'Produits en forte hausse sur AliExpress',
      description: 'Des produits AliExpress qui se vendent plus vite que d’habitude selon notre relevé quotidien des commandes, avec le prix de chacun.',
      h1: 'En forte hausse en ce moment',
      intro: 'Ces produits se sont vendus plus vite que d’habitude ces derniers jours, selon notre relevé quotidien des commandes.',
    },
    picks: {
      title: 'Les sélections du jour sur AliExpress',
      description: 'Des produits AliExpress choisis d’après les prix et les commandes que nous relevons chaque jour.',
      h1: 'Les sélections du jour',
      intro: 'Choisies d’après les prix et les commandes que nous relevons chaque jour.',
    },
    empty: 'Il n’y a rien à afficher ici pour le moment.',
    all: 'Voir les produits les plus vendus',
  },
  de: {
    rising: {
      title: 'Stark gefragte Produkte auf AliExpress',
      description: 'AliExpress-Produkte, die sich nach unserer täglichen Bestellzählung schneller verkaufen als sonst, jeweils mit Preis.',
      h1: 'Gerade stark im Kommen',
      intro: 'Diese Produkte haben sich in den letzten Tagen schneller verkauft als sonst, nach unserer täglichen Bestellzählung.',
    },
    picks: {
      title: 'Die Tipps von heute auf AliExpress',
      description: 'AliExpress-Produkte, ausgewählt nach den Preisen und Bestellzahlen, die wir jeden Tag erfassen.',
      h1: 'Die Tipps von heute',
      intro: 'Ausgewählt nach den Preisen und Bestellzahlen, die wir jeden Tag erfassen.',
    },
    empty: 'Hier gibt es gerade nichts anzuzeigen.',
    all: 'Die meistverkauften Produkte ansehen',
  },
  es: {
    rising: {
      title: 'Productos que suben con fuerza en AliExpress',
      description: 'Productos de AliExpress que se venden más rápido de lo habitual según nuestro recuento diario de pedidos, con el precio de cada uno.',
      h1: 'Subiendo con fuerza ahora',
      intro: 'Estos productos se han vendido más rápido de lo habitual en los últimos días, según nuestro recuento diario de pedidos.',
    },
    picks: {
      title: 'Los elegidos de hoy en AliExpress',
      description: 'Productos de AliExpress elegidos según los precios y los pedidos que registramos cada día.',
      h1: 'Los elegidos de hoy',
      intro: 'Elegidos según los precios y los pedidos que registramos cada día.',
    },
    empty: 'Ahora mismo no hay nada que mostrar aquí.',
    all: 'Ver los productos más vendidos',
  },
  it: {
    rising: {
      title: 'Prodotti in forte crescita su AliExpress',
      description: 'Prodotti AliExpress che si vendono più in fretta del solito secondo il nostro conteggio giornaliero degli ordini, con il prezzo di ciascuno.',
      h1: 'In forte crescita ora',
      intro: 'Negli ultimi giorni questi prodotti si sono venduti più in fretta del solito, secondo il nostro conteggio giornaliero degli ordini.',
    },
    picks: {
      title: 'I consigliati di oggi su AliExpress',
      description: 'Prodotti AliExpress scelti in base ai prezzi e agli ordini che registriamo ogni giorno.',
      h1: 'I consigliati di oggi',
      intro: 'Scelti in base ai prezzi e agli ordini che registriamo ogni giorno.',
    },
    empty: 'Al momento non c’è nulla da mostrare qui.',
    all: 'Vedi i prodotti più venduti',
  },
  ru: {
    rising: {
      title: 'Товары AliExpress, которые быстро набирают популярность',
      description: 'Товары с AliExpress, которые сейчас продаются быстрее обычного по нашему ежедневному подсчёту заказов, с ценой каждого.',
      h1: 'Быстро набирают популярность',
      intro: 'В последние дни эти товары продавались быстрее обычного по нашему ежедневному подсчёту заказов.',
    },
    picks: {
      title: 'Подборка товаров AliExpress на сегодня',
      description: 'Товары с AliExpress, выбранные по ценам и числу заказов, которые мы записываем каждый день.',
      h1: 'Подборка на сегодня',
      intro: 'Товары выбраны по ценам и числу заказов, которые мы записываем каждый день.',
    },
    empty: 'Сейчас здесь нечего показать.',
    all: 'Посмотреть самые продаваемые товары',
  },
};

export function hubFallbackCopy(lang: string, mode: HubFallback): HubCopy & { all: string } {
  const c = HUB[lang] || HUB.en;
  return { ...(mode === 'rising' ? c.rising : c.picks), ...(mode === 'empty' ? { intro: c.empty } : {}), all: c.all };
}
