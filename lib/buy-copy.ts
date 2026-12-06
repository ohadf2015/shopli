export interface BuyCopy {
  cta: string;
  /** One word or two, for a button that must stay on one line in a two-column mobile grid. */
  ctaShort: string;
  positive: string;
  orders: string;
  protection: string;
  note: string;
  now: string;
  was: string;
  verified: string;
  listPrice: string;
  tracked: (days: number) => string;
  /** Rail headings: products like this one, or, when too few are alike, popular ones. */
  similar: string;
  popular: string;
}

const BUY_COPY: Record<string, BuyCopy> = {
  en: { similar: 'More like this', popular: 'Popular on AliExpress', ctaShort: 'View deal', cta: 'View deal on AliExpress', positive: '% positive', orders: '+ orders', protection: 'AliExpress buyer protection', note: 'We may earn a commission. Your price stays the same.', now: 'on AliExpress now', was: 'was', verified: 'Verified drop', listPrice: "Seller's list price", tracked: (n) => `Price checked against ${n} days of our own records` },
  he: { similar: 'מוצרים דומים', popular: 'מוצרים פופולריים באליאקספרס', ctaShort: 'לדיל', cta: 'לצפייה בדיל באליאקספרס', positive: '% ביקורות חיוביות', orders: '+ הזמנות', protection: 'הגנת הקונה של אליאקספרס', note: 'ייתכן שנקבל עמלה. המחיר שלכם לא משתנה.', now: 'באליאקספרס עכשיו', was: 'היה', verified: 'ירידה מאומתת', listPrice: "מחיר מחירון של המוכר", tracked: (n) => `המחיר נבדק מול ${n} ימים של מעקב שלנו` },
  fr: { similar: 'Produits similaires', popular: 'Populaires sur AliExpress', ctaShort: "Voir l'offre", cta: "Voir l'offre sur AliExpress", positive: ' % d’avis positifs', orders: '+ commandes', protection: 'Protection acheteur AliExpress', note: 'Nous pouvons toucher une commission. Votre prix ne change pas.', now: 'sur AliExpress', was: 'avant', verified: 'Baisse vérifiée', listPrice: "Prix catalogue du vendeur", tracked: (n) => `Prix comparé à ${n} jours de relevés` },
  de: { similar: 'Ähnliche Produkte', popular: 'Beliebt auf AliExpress', ctaShort: 'Zum Angebot', cta: 'Angebot auf AliExpress ansehen', positive: ' % positive Bewertungen', orders: '+ Bestellungen', protection: 'AliExpress-Käuferschutz', note: 'Wir erhalten eventuell eine Provision. Dein Preis bleibt gleich.', now: 'auf AliExpress', was: 'vorher', verified: 'Geprüfte Preissenkung', listPrice: "Listenpreis des Verkäufers", tracked: (n) => `Preis mit ${n} Tagen eigener Preisdaten verglichen` },
  es: { similar: 'Productos similares', popular: 'Populares en AliExpress', ctaShort: 'Ver oferta', cta: 'Ver oferta en AliExpress', positive: '% de valoraciones positivas', orders: '+ pedidos', protection: 'Protección al comprador de AliExpress', note: 'Podemos recibir una comisión. Tu precio no cambia.', now: 'en AliExpress', was: 'antes', verified: 'Bajada verificada', listPrice: "Precio de lista del vendedor", tracked: (n) => `Precio comparado con ${n} días de registros propios` },
  it: { similar: 'Prodotti simili', popular: 'Popolari su AliExpress', ctaShort: "Vedi l'offerta", cta: "Vedi l'offerta su AliExpress", positive: '% di feedback positivi', orders: '+ ordini', protection: 'Protezione acquirenti AliExpress', note: 'Potremmo ricevere una commissione. Il tuo prezzo non cambia.', now: 'su AliExpress', was: 'prima', verified: 'Calo verificato', listPrice: "Prezzo di listino del venditore", tracked: (n) => `Prezzo confrontato con ${n} giorni di rilevazioni` },
  ru: { similar: 'Похожие товары', popular: 'Популярное на AliExpress', ctaShort: 'К предложению', cta: 'Открыть предложение на AliExpress', positive: '% положительных отзывов', orders: '+ заказов', protection: 'Защита покупателя AliExpress', note: 'Мы можем получить комиссию. Цена для вас не меняется.', now: 'на AliExpress', was: 'было', verified: 'Подтверждённое снижение', listPrice: "Цена продавца по прейскуранту", tracked: (n) => `Цена сверена с историей за ${n} дн.` },
};

export function buyCopy(lang: string | undefined): BuyCopy {
  return BUY_COPY[lang || 'en'] || BUY_COPY.en;
}
