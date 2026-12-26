import { plural } from './page-format';

export interface BuyCopy {
  cta: string;
  /** One word or two, for a button that must stay on one line in a two-column mobile grid. */
  ctaShort: string;
  /**
   * Same button, for a card whose price is not under the product's own usual price:
   * it does not call the product a deal. Also short enough for one line.
   */
  ctaCheck: string;
  positive: string;
  orders: string;
  oneOrder?: string;
  protection: string;
  note: string;
  now: string;
  /** Before a date, when the price could not be read again since. */
  lastChecked: string;
  checkedToday: string;
  checkedYesterday: string;
  photos: { all: string; one: (n: number, of: number) => string };
  was: string;
  verified: string;
  listPrice: string;
  tracked: (days: number) => string;
  /** Rail headings: products like this one, or, when too few are alike, popular ones. */
  similar: string;
  popular: string;
}

const BUY_COPY: Record<string, BuyCopy> = {
  en: { photos: { all: 'Product photos', one: (n, of) => `Photo ${n} of ${of}` }, lastChecked: "Price last checked on", checkedToday: 'Price checked today', checkedYesterday: 'Price checked yesterday', similar: 'More like this', popular: 'Popular on AliExpress', ctaCheck: 'Check price', ctaShort: 'View deal', cta: 'Buy on AliExpress', positive: '% positive', orders: '+ orders', protection: 'AliExpress buyer protection', note: 'We may earn a commission. Your price stays the same.', now: 'on AliExpress now', was: 'was', verified: 'Verified drop', listPrice: "Seller's list price", tracked: (n) => `Price checked against ${n} days of our own records` },
  he: { photos: { all: 'תמונות המוצר', one: (n, of) => `תמונה ${n} מתוך ${of}` }, lastChecked: "המחיר נבדק לאחרונה ב־", checkedToday: 'המחיר נבדק היום', checkedYesterday: 'המחיר נבדק אתמול', similar: 'מוצרים דומים', popular: 'מוצרים פופולריים באליאקספרס', ctaCheck: 'בדיקת מחיר', ctaShort: 'לדיל', cta: 'לקנייה באליאקספרס', positive: '% ביקורות חיוביות', orders: '+ הזמנות', protection: 'הגנת הקונה של אליאקספרס', note: 'ייתכן שנקבל עמלה. המחיר שלכם לא משתנה.', now: 'באליאקספרס עכשיו', was: 'היה', verified: 'ירידה מאומתת', listPrice: "מחיר מחירון של המוכר", tracked: (n) => `המחיר נבדק מול ${n} ימים של מעקב שלנו` },
  fr: { photos: { all: 'Photos du produit', one: (n, of) => `Photo ${n} sur ${of}` }, lastChecked: "Prix vérifié pour la dernière fois le", checkedToday: 'Prix vérifié aujourd’hui', checkedYesterday: 'Prix vérifié hier', similar: 'Produits similaires', popular: 'Populaires sur AliExpress', ctaCheck: 'Voir le prix', ctaShort: "Voir l'offre", cta: 'Acheter sur AliExpress', positive: ' % d’avis positifs', orders: '+ commandes', oneOrder: '+ commande', protection: 'Protection acheteur AliExpress', note: 'Nous pouvons toucher une commission. Votre prix ne change pas.', now: 'sur AliExpress', was: 'avant', verified: 'Baisse vérifiée', listPrice: "Prix catalogue du vendeur", tracked: (n) => `Prix comparé à ${plural('fr', n, `${n} jour`, `${n} jours`)} de relevés` },
  de: { photos: { all: 'Produktfotos', one: (n, of) => `Foto ${n} von ${of}` }, lastChecked: "Preis zuletzt geprüft am", checkedToday: 'Preis heute geprüft', checkedYesterday: 'Preis gestern geprüft', similar: 'Ähnliche Produkte', popular: 'Beliebt auf AliExpress', ctaCheck: 'Preis ansehen', ctaShort: 'Zum Angebot', cta: 'Bei AliExpress kaufen', positive: ' % positive Bewertungen', orders: '+ Bestellungen', oneOrder: '+ Bestellung', protection: 'AliExpress-Käuferschutz', note: 'Wir erhalten eventuell eine Provision. Dein Preis bleibt gleich.', now: 'auf AliExpress', was: 'vorher', verified: 'Geprüfte Preissenkung', listPrice: "Listenpreis des Verkäufers", tracked: (n) => `Preis mit ${plural('de', n, `${n} Tag`, `${n} Tagen`)} eigener Preisdaten verglichen` },
  es: { photos: { all: 'Fotos del producto', one: (n, of) => `Foto ${n} de ${of}` }, lastChecked: "Precio comprobado por última vez el", checkedToday: 'Precio comprobado hoy', checkedYesterday: 'Precio comprobado ayer', similar: 'Productos similares', popular: 'Populares en AliExpress', ctaCheck: 'Ver precio', ctaShort: 'Ver oferta', cta: 'Comprar en AliExpress', positive: '% de valoraciones positivas', orders: '+ pedidos', oneOrder: '+ pedido', protection: 'Protección al comprador de AliExpress', note: 'Podemos recibir una comisión. Tu precio no cambia.', now: 'en AliExpress', was: 'antes', verified: 'Bajada verificada', listPrice: "Precio de lista del vendedor", tracked: (n) => `Precio comparado con ${plural('es', n, `${n} día`, `${n} días`)} de registros propios` },
  it: { photos: { all: 'Foto del prodotto', one: (n, of) => `Foto ${n} di ${of}` }, lastChecked: "Prezzo controllato l'ultima volta il", checkedToday: 'Prezzo controllato oggi', checkedYesterday: 'Prezzo controllato ieri', similar: 'Prodotti simili', popular: 'Popolari su AliExpress', ctaCheck: 'Vedi prezzo', ctaShort: "Vedi l'offerta", cta: 'Acquista su AliExpress', positive: '% di feedback positivi', orders: '+ ordini', oneOrder: '+ ordine', protection: 'Protezione acquirenti AliExpress', note: 'Potremmo ricevere una commissione. Il tuo prezzo non cambia.', now: 'su AliExpress', was: 'prima', verified: 'Calo verificato', listPrice: "Prezzo di listino del venditore", tracked: (n) => `Prezzo confrontato con ${plural('it', n, `${n} giorno`, `${n} giorni`)} di rilevazioni` },
  ru: { photos: { all: 'Фотографии товара', one: (n, of) => `Фото ${n} из ${of}` }, lastChecked: "Цена проверена в последний раз", checkedToday: 'Цена проверена сегодня', checkedYesterday: 'Цена проверена вчера', similar: 'Похожие товары', popular: 'Популярное на AliExpress', ctaCheck: 'Смотреть цену', ctaShort: 'К предложению', cta: 'Купить на AliExpress', positive: '% положительных отзывов', orders: '+ заказов', protection: 'Защита покупателя AliExpress', note: 'Мы можем получить комиссию. Цена для вас не меняется.', now: 'на AliExpress', was: 'было', verified: 'Подтверждённое снижение', listPrice: "Цена продавца по прейскуранту", tracked: (n) => `Цена сверена с историей за ${n} дн.` },
};

export function buyCopy(lang: string | undefined): BuyCopy {
  return BUY_COPY[lang || 'en'] || BUY_COPY.en;
}
