import { plural, type PageLang } from './page-format';

/** The description, specification and question texts of a product page, in every page language. */
export interface PdpBodyCopy {
  about: {
    /** Title, price and shipping in one line; `category` is the store's own category path. */
    lead: (title: string, price: string, freeShipping: boolean, category: string) => string;
    soldBy: (shop: string) => string;
    rated: (pct: number) => string;
    orders: (n: string, count: number) => string;
    closing: string;
  };
  price: string;
  listPrice: string;
  sellerDiscount: string;
  category: string;
  seller: string;
  shipping: string;
  free: string;
  atCheckout: string;
  sold: string;
  units: (n: string, count: number) => string;
  faq: {
    shipping: string;
    shippingFree: string;
    shippingPaid: string;
    delivery: string;
    deliveryA: string;
    where: string;
    whereA: string;
    returns: string;
    returnsA: string;
  };
}

/** English and Hebrew build their description in lib/pdp.ts, because the page's structured data carries the same text. */
export const PDP_BODY_COPY: { [L in PageLang]: L extends 'en' | 'he' ? Omit<PdpBodyCopy, 'about'> : PdpBodyCopy } = {
  en: {
    price: 'Price',
    listPrice: "Seller's list price",
    sellerDiscount: "Seller's discount",
    category: 'Category',
    seller: 'Seller',
    shipping: 'Shipping',
    free: 'Free',
    atCheckout: 'Shown at AliExpress checkout',
    sold: 'Sold',
    units: (n) => `${n}+ units`,
    faq: {
      shipping: 'How much is shipping?',
      shippingFree: 'Shipping for this item is free via AliExpress.',
      shippingPaid: 'Shipping is calculated at AliExpress checkout by destination and speed.',
      delivery: 'How long does delivery take?',
      deliveryA: 'Delivery time depends on your destination and the shipping speed you pick at AliExpress checkout.',
      where: 'Where do I complete the purchase?',
      whereA: 'Checkout happens on AliExpress — hit the buy button and you will be redirected to the secure product page.',
      returns: 'What is the return policy?',
      returnsA: 'Returns are handled under the AliExpress buyer-protection policy.',
    },
  },
  he: {
    price: 'מחיר',
    listPrice: 'מחיר מחירון של המוכר',
    sellerDiscount: 'הנחה לפי המוכר',
    category: 'קטגוריה',
    seller: 'מוכר',
    shipping: 'משלוח',
    free: 'חינם',
    atCheckout: 'לפי הקופה באלי אקספרס',
    sold: 'נמכרו',
    units: (n) => `${n}+ יחידות`,
    faq: {
      shipping: 'כמה עולה המשלוח?',
      shippingFree: 'המשלוח למוצר זה חינם דרך אלי אקספרס.',
      shippingPaid: 'דמי המשלוח מחושבים בקופה של אלי אקספרס לפי יעד ומהירות.',
      delivery: 'כמה זמן לוקח למוצר להגיע?',
      deliveryA: 'זמן המשלוח תלוי ביעד ובמהירות המשלוח שבוחרים בקופה של אלי אקספרס.',
      where: 'איפה משלימים את הרכישה?',
      whereA: 'הרכישה מתבצעת באלי אקספרס — לחצו על כפתור הקנייה ותועברו לעמוד המוצר המאובטח.',
      returns: 'מה מדיניות ההחזרות?',
      returnsA: 'החזרות מטופלות לפי מדיניות ההגנה על הקונים של אלי אקספרס.',
    },
  },
  fr: {
    about: {
      lead: (title, price, free, category) =>
        `${title} à ${price}, ${free ? 'livraison gratuite' : 'hors frais de livraison éventuels'}${category ? ` (${category})` : ''}.`,
      soldBy: (shop) => `Vendu par ${shop}.`,
      rated: (pct) => `${pct} % des acheteurs lui donnent un avis positif.`,
      orders: (n, count) => plural('fr', count, `Plus de ${n} commande à ce jour.`, `Plus de ${n} commandes à ce jour.`),
      closing:
        'L’achat se fait sur AliExpress, avec sa protection acheteur. Le délai de livraison dépend de votre adresse et du mode d’envoi choisi au paiement. Shopli compare le prix à son historique pour que vous sachiez si c’est une vraie bonne affaire.',
    },
    price: 'Prix',
    listPrice: 'Prix catalogue du vendeur',
    sellerDiscount: 'Remise annoncée par le vendeur',
    category: 'Catégorie',
    seller: 'Vendeur',
    shipping: 'Livraison',
    free: 'Gratuite',
    atCheckout: 'Indiquée au paiement sur AliExpress',
    sold: 'Ventes',
    units: (n, count) => plural('fr', count, `${n}+ unité`, `${n}+ unités`),
    faq: {
      shipping: 'Combien coûte la livraison ?',
      shippingFree: 'La livraison de cet article est gratuite sur AliExpress.',
      shippingPaid: 'Les frais sont calculés au paiement sur AliExpress, selon l’adresse et le mode d’envoi.',
      delivery: 'Quel est le délai de livraison ?',
      deliveryA: 'Il dépend de votre adresse et du mode d’envoi que vous choisissez au paiement sur AliExpress.',
      where: 'Où se fait l’achat ?',
      whereA: 'Sur AliExpress : le bouton d’achat vous amène à la page sécurisée du produit.',
      returns: 'Comment se passent les retours ?',
      returnsA: 'Les retours suivent les règles de la protection acheteur d’AliExpress.',
    },
  },
  de: {
    about: {
      lead: (title, price, free, category) =>
        `${title} für ${price}, ${free ? 'Versand kostenlos' : 'eventuelle Versandkosten nicht eingerechnet'}${category ? ` (${category})` : ''}.`,
      soldBy: (shop) => `Verkauft von ${shop}.`,
      rated: (pct) => `${pct} % der Käufer bewerten es positiv.`,
      orders: (n, count) => plural('de', count, `Bisher mehr als ${n} Bestellung.`, `Bisher mehr als ${n} Bestellungen.`),
      closing:
        'Gekauft wird bei AliExpress, mit dem Käuferschutz von AliExpress. Die Lieferzeit hängt vom Zielort und von der Versandart ab, die du an der Kasse wählst. Shopli vergleicht den Preis mit seinem bisherigen Verlauf, damit du siehst, ob das Angebot wirklich gut ist.',
    },
    price: 'Preis',
    listPrice: 'Listenpreis des Verkäufers',
    sellerDiscount: 'Rabatt laut Verkäufer',
    category: 'Kategorie',
    seller: 'Verkäufer',
    shipping: 'Versand',
    free: 'Kostenlos',
    atCheckout: 'Wird an der AliExpress-Kasse angezeigt',
    sold: 'Verkauft',
    units: (n) => `${n}+ Stück`,
    faq: {
      shipping: 'Was kostet der Versand?',
      shippingFree: 'Der Versand ist bei diesem Artikel über AliExpress kostenlos.',
      shippingPaid: 'Die Versandkosten berechnet AliExpress an der Kasse, je nach Zielort und Versandart.',
      delivery: 'Wie lange dauert die Lieferung?',
      deliveryA: 'Das hängt vom Zielort und von der Versandart ab, die du an der AliExpress-Kasse wählst.',
      where: 'Wo schließe ich den Kauf ab?',
      whereA: 'Bei AliExpress. Über den Kaufen-Button kommst du auf die sichere Produktseite.',
      returns: 'Wie funktioniert die Rückgabe?',
      returnsA: 'Für Rückgaben gelten die Regeln des AliExpress-Käuferschutzes.',
    },
  },
  es: {
    about: {
      lead: (title, price, free, category) =>
        `${title} por ${price}, ${free ? 'con envío gratis' : 'sin contar el envío, si lo hay'}${category ? ` (${category})` : ''}.`,
      soldBy: (shop) => `Lo vende ${shop}.`,
      rated: (pct) => `El ${pct} % de los compradores lo valora de forma positiva.`,
      orders: (n, count) => plural('es', count, `Más de ${n} pedido hasta ahora.`, `Más de ${n} pedidos hasta ahora.`),
      closing:
        'La compra se hace en AliExpress, con su protección al comprador. El plazo de entrega depende del destino y del tipo de envío que elijas al pagar. Shopli compara el precio con su historial para que sepas si es una buena oferta de verdad.',
    },
    price: 'Precio',
    listPrice: 'Precio de lista del vendedor',
    sellerDiscount: 'Descuento según el vendedor',
    category: 'Categoría',
    seller: 'Vendedor',
    shipping: 'Envío',
    free: 'Gratis',
    atCheckout: 'Se indica al pagar en AliExpress',
    sold: 'Vendidos',
    units: (n, count) => plural('es', count, `${n}+ unidad`, `${n}+ unidades`),
    faq: {
      shipping: '¿Cuánto cuesta el envío?',
      shippingFree: 'El envío de este artículo es gratis en AliExpress.',
      shippingPaid: 'AliExpress lo calcula al pagar, según el destino y el tipo de envío.',
      delivery: '¿Cuánto tarda en llegar?',
      deliveryA: 'Depende del destino y del tipo de envío que elijas al pagar en AliExpress.',
      where: '¿Dónde se completa la compra?',
      whereA: 'En AliExpress. El botón de compra te lleva a la página segura del producto.',
      returns: '¿Cómo funcionan las devoluciones?',
      returnsA: 'Las devoluciones siguen las normas de protección al comprador de AliExpress.',
    },
  },
  it: {
    about: {
      lead: (title, price, free, category) =>
        `${title} a ${price}, ${free ? 'con spedizione gratuita' : 'escluse eventuali spese di spedizione'}${category ? ` (${category})` : ''}.`,
      soldBy: (shop) => `Venduto da ${shop}.`,
      rated: (pct) => `Il ${pct}% degli acquirenti lo valuta positivamente.`,
      orders: (n, count) => plural('it', count, `Più di ${n} ordine finora.`, `Più di ${n} ordini finora.`),
      closing:
        'L’acquisto si completa su AliExpress, con la sua protezione acquirenti. I tempi di consegna dipendono dalla destinazione e dal tipo di spedizione che scegli al pagamento. Shopli confronta il prezzo con il suo storico, così sai se è davvero un buon affare.',
    },
    price: 'Prezzo',
    listPrice: 'Prezzo di listino del venditore',
    sellerDiscount: 'Sconto secondo il venditore',
    category: 'Categoria',
    seller: 'Venditore',
    shipping: 'Spedizione',
    free: 'Gratuita',
    atCheckout: 'Indicata al pagamento su AliExpress',
    sold: 'Venduti',
    units: (n, count) => plural('it', count, `${n}+ pezzo`, `${n}+ pezzi`),
    faq: {
      shipping: 'Quanto costa la spedizione?',
      shippingFree: 'Per questo articolo la spedizione è gratuita su AliExpress.',
      shippingPaid: 'La calcola AliExpress al pagamento, in base alla destinazione e al tipo di spedizione.',
      delivery: 'Quanto tempo ci mette ad arrivare?',
      deliveryA: 'Dipende dalla destinazione e dal tipo di spedizione che scegli al pagamento su AliExpress.',
      where: 'Dove si completa l’acquisto?',
      whereA: 'Su AliExpress: il pulsante di acquisto ti porta alla pagina sicura del prodotto.',
      returns: 'Come funzionano i resi?',
      returnsA: 'I resi seguono le regole della protezione acquirenti di AliExpress.',
    },
  },
  ru: {
    about: {
      lead: (title, price, free, category) =>
        `${title} за ${price}, ${free ? 'доставка бесплатная' : 'без учёта доставки, если она платная'}${category ? ` (${category})` : ''}.`,
      soldBy: (shop) => `Продавец: ${shop}.`,
      rated: (pct) => `Положительных оценок от покупателей: ${pct}%.`,
      orders: (n) => `Всего заказов: больше ${n}.`,
      closing:
        'Покупка оформляется на AliExpress, под защитой покупателя AliExpress. Срок доставки зависит от адреса и способа доставки, который вы выберете при оформлении. Shopli сравнивает цену с её историей, чтобы было видно, действительно ли это выгодно.',
    },
    price: 'Цена',
    listPrice: 'Цена продавца по прейскуранту',
    sellerDiscount: 'Скидка по данным продавца',
    category: 'Категория',
    seller: 'Продавец',
    shipping: 'Доставка',
    free: 'Бесплатно',
    atCheckout: 'Указана при оформлении на AliExpress',
    sold: 'Продано',
    units: (n) => `${n}+ шт.`,
    faq: {
      shipping: 'Сколько стоит доставка?',
      shippingFree: 'Доставка этого товара на AliExpress бесплатная.',
      shippingPaid: 'AliExpress рассчитает её при оформлении заказа, по адресу и способу доставки.',
      delivery: 'Сколько идёт доставка?',
      deliveryA: 'Срок зависит от адреса и способа доставки, который вы выберете при оформлении на AliExpress.',
      where: 'Где оформляется покупка?',
      whereA: 'На AliExpress. Кнопка покупки откроет защищённую страницу товара.',
      returns: 'Как вернуть товар?',
      returnsA: 'Возвраты проходят по правилам защиты покупателей AliExpress.',
    },
  },
};
