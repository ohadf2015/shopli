/** How old a price on a page can be (see PRICE_PAGE_CACHE and lib/api-cache.ts), and how often the history is recorded. */
const PRICE_NOTE: Record<string, string> = {
  en: 'Prices on this page come from AliExpress and are usually no more than a few hours old, so check the final price there. For our price history we record one price a day.',
  he: 'המחירים בעמוד מגיעים מאליאקספרס ובדרך כלל עודכנו בשעות האחרונות, אז כדאי לבדוק שם את המחיר הסופי. להיסטוריית המחירים אנחנו רושמים מחיר אחד ביום.',
  fr: 'Les prix de cette page viennent d’AliExpress et datent en général de quelques heures au plus ; vérifiez le prix final sur place. Pour notre historique, nous relevons un prix par jour.',
  de: 'Die Preise auf dieser Seite kommen von AliExpress und sind meist höchstens ein paar Stunden alt. Prüfen Sie den Endpreis dort. Für unseren Preisverlauf erfassen wir einen Preis pro Tag.',
  es: 'Los precios de esta página vienen de AliExpress y suelen tener unas horas como mucho, así que comprueba allí el precio final. Para nuestro historial registramos un precio al día.',
  it: 'I prezzi di questa pagina arrivano da AliExpress e di solito risalgono al massimo a qualche ora fa: controlla lì il prezzo finale. Per il nostro storico registriamo un prezzo al giorno.',
  ru: 'Цены на этой странице взяты с AliExpress и обычно обновлены не больше нескольких часов назад, поэтому проверяйте итоговую цену там. Для истории цен мы записываем одну цену в день.',
};

export const priceNote = (lang: string | undefined): string => PRICE_NOTE[lang || 'en'] ?? PRICE_NOTE.en;
