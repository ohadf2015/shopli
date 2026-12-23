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

const COPY: Record<string, { note: string; source: string }> = {
  en: { note: 'Parcels from outside the EU worth up to €150 carry €3 customs duty for each type of item. The seller or importer pays it, so check your total at checkout.', source: 'EU rules' },
  de: { note: 'Für Sendungen von außerhalb der EU bis 150 € fallen 3 € Zoll je Warenart an. Verkäufer oder Importeur zahlen ihn, prüfe also die Endsumme an der Kasse.', source: 'EU-Regeln (Englisch)' },
  fr: { note: 'Les colis venant de hors de l’UE jusqu’à 150 € supportent 3 € de droits de douane par type d’article. Le vendeur ou l’importateur les paie : vérifiez le total au moment de payer.', source: 'Règles de l’UE (en anglais)' },
  it: { note: 'I pacchi da fuori UE fino a 150 € pagano 3 € di dazio per ogni tipo di articolo. Lo versa il venditore o l’importatore: controlla il totale al pagamento.', source: 'Regole UE (in inglese)' },
  es: { note: 'Los paquetes de fuera de la UE de hasta 150 € pagan 3 € de arancel por cada tipo de artículo. Lo abona el vendedor o el importador, así que revisa el total al pagar.', source: 'Normas de la UE (en inglés)' },
};

export function euDutyNote(region: string, lang: string, price: number, now = Date.now()) {
  if (!EU_REGIONS.includes(region) || price > MAX_VALUE_EUR || now >= ENDS) return null;
  return COPY[lang] || COPY.en;
}
