import type { RegionConfig } from './regions';

type Lang = RegionConfig['lang'];

/** The words on each language's default share image. scripts/share-images.mjs draws them; the alt text repeats them. */
export const SHARE_COPY: Record<Lang, { headline: [string, string]; line: string }> = {
  en: { headline: ['AliExpress prices,', 'recorded every day'], line: 'See whether today’s price is really below the usual one.' },
  he: { headline: ['מחירים מאליאקספרס,', 'מתועדים כל יום'], line: 'בדקו אם המחיר של היום באמת נמוך מהמחיר הרגיל.' },
  fr: { headline: ['Les prix AliExpress,', 'relevés chaque jour'], line: 'Voyez si le prix du jour est vraiment inférieur au prix habituel.' },
  de: { headline: ['AliExpress-Preise,', 'jeden Tag erfasst'], line: 'Sehen Sie, ob der heutige Preis wirklich unter dem üblichen liegt.' },
  es: { headline: ['Precios de AliExpress,', 'registrados cada día'], line: 'Comprueba si el precio de hoy es de verdad inferior al habitual.' },
  it: { headline: ['Prezzi AliExpress,', 'registrati ogni giorno'], line: 'Scopri se il prezzo di oggi è davvero più basso del solito.' },
  ru: { headline: ['Записываем цены на', 'AliExpress каждый день'], line: 'Проверьте, действительно ли сегодняшняя цена ниже обычной.' },
};

export const SHARE_SIZE = { width: 1200, height: 630 };

/** English keeps the original file name, which cached cards and other sites already point at. */
export const shareImageFile = (lang: Lang): string => (lang === 'en' ? 'og-default.png' : `og-default-${lang}.png`);

export const shareImageAlt = (lang: Lang): string => `Shopli: ${SHARE_COPY[lang].headline.join(' ')}. ${SHARE_COPY[lang].line}`;
