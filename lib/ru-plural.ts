const SALES: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'продажа', few: 'продажи' };
const rules = new Intl.PluralRules('ru');

/** "продажа", "продажи" or "продаж", whichever the number takes. */
export const ruSales = (count: number) => SALES[rules.select(count)] ?? 'продаж';
