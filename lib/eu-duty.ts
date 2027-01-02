/**
 * The temporary EU customs duty on low-value imports (Council Regulation (EU) 2026/382): EUR 3 per
 * item by tariff classification, on consignments up to EUR 150, from 1 July 2026 to 1 July 2028,
 * declared and paid by the seller or importer. Checked 2026-12-23 on the Commission page below.
 * No official page says whether a shop's listed price already includes it, so we do not either.
 */
export const EU_DUTY_SOURCE =
  'https://taxation-customs.ec.europa.eu/news/guidance-and-legal-text-temporary-flat-fee-low-value-imports-which-will-apply-until-1-july-2028-2026-06-08_en';
const EU_REGIONS = ['eu', 'de', 'fr', 'it', 'es'];
const ENDS = Date.parse('2028-07-01T00:00:00Z');
const MAX_VALUE_EUR = 150;
/** Euros per type of item. */
export const EU_DUTY_EUR = 3;

const COPY: Record<string, { note: string; source: string }> = {
  en: { note: 'A €3 customs duty may apply to eligible parcels from outside the EU worth up to €150, for each type of item. Check the AliExpress checkout total to see whether the duty is already included.', source: 'EU rules' },
  de: { note: 'Für berechtigte Sendungen von außerhalb der EU bis 150 € kann ein Zoll von 3 € je Warenart anfallen. Prüfe an der AliExpress-Kasse, ob der Zoll schon im Gesamtbetrag enthalten ist.', source: 'EU-Regeln (Englisch)' },
  fr: { note: 'Des droits de douane de 3 € peuvent s’appliquer aux colis éligibles venant de hors de l’UE jusqu’à 150 €, par type d’article. Vérifiez le total au paiement sur AliExpress pour voir si ces droits sont déjà inclus.', source: 'Règles de l’UE (en anglais)' },
  it: { note: 'Ai pacchi idonei da fuori UE fino a 150 € può essere applicato un dazio di 3 € per ogni tipo di articolo. Controlla il totale al pagamento su AliExpress per vedere se il dazio è già incluso.', source: 'Regole UE (in inglese)' },
  es: { note: 'A los paquetes que cumplan los requisitos, enviados desde fuera de la UE y de hasta 150 €, se les puede aplicar un arancel de 3 € por cada tipo de artículo. Revisa el total al pagar en AliExpress para ver si el arancel ya está incluido.', source: 'Normas de la UE (en inglés)' },
};

export function euDutyNote(region: string, lang: string, price: number, now = Date.now()) {
  if (!EU_REGIONS.includes(region) || price > MAX_VALUE_EUR || now >= ENDS) return null;
  return COPY[lang] || COPY.en;
}
