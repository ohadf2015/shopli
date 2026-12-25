/** What a share card's footer says, by the kind of page its link opens. */
const FOOTER: Record<string, { product: string; alternative: string; collection: string }> = {
  en: { product: 'Price history on Shopli', alternative: 'AliExpress match on Shopli', collection: 'See the products on Shopli' },
  he: { product: 'היסטוריית המחיר בשופלי', alternative: 'החלופה מאליאקספרס בשופלי', collection: 'לצפייה במוצרים בשופלי' },
  fr: { product: 'Historique des prix sur Shopli', alternative: 'L’équivalent AliExpress sur Shopli', collection: 'Voir les produits sur Shopli' },
  de: { product: 'Preisverlauf auf Shopli', alternative: 'Die AliExpress-Alternative auf Shopli', collection: 'Produkte auf Shopli ansehen' },
  es: { product: 'Historial de precios en Shopli', alternative: 'La alternativa de AliExpress en Shopli', collection: 'Ver los productos en Shopli' },
  it: { product: 'Storico dei prezzi su Shopli', alternative: 'L’alternativa AliExpress su Shopli', collection: 'Vedi i prodotti su Shopli' },
  ru: { product: 'История цены на Shopli', alternative: 'Вариант с AliExpress на Shopli', collection: 'Смотреть товары на Shopli' },
};

export const ogFooter = (kind: 'product' | 'alternative' | 'collection', lang?: string | null): string =>
  (Object.prototype.hasOwnProperty.call(FOOTER, lang ?? '') ? FOOTER[lang!] : FOOTER.en)[kind];
