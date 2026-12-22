/**
 * Pull an AliExpress product id out of whatever a shopper pastes into search:
 * a full item URL (any aliexpress.* host, any language subdomain), a mobile
 * "m." link, or a bare product id. Returns null for anything else, so ordinary
 * searches behave exactly as before.
 *
 * Short share links (a.aliexpress.com/_xxxx, s.click.aliexpress.com) carry no
 * id and would need a network round-trip to resolve, so they are left alone.
 */
export function aliexpressIdFromInput(input: string): string | null {
  const s = (input || '').trim();
  if (!s) return null;
  if (/^\d{10,20}$/.test(s)) return s;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  if (!/(^|\.)aliexpress\.[a-z.]+$/i.test(url.hostname)) return null;
  const m = url.pathname.match(/\/item\/(?:[^/]*\D)?(\d{10,20})\.html/i);
  if (m) return m[1];
  const q = url.searchParams.get('productId') || url.searchParams.get('product_id');
  return q && /^\d{10,20}$/.test(q) ? q : null;
}

/** Longer than any text the app shares; the rest is not read. */
const MAX_TEXT = 2048;
const URL_IN_TEXT = /(?:https?:\/\/|www\.)\S+/gi;
const BARE_LINK = /(^|[^\w.-])[\w.-]*aliexpress\.[a-z.]+\/\S*/gi;
/** "I just found this on AliExpress:" in any language: a short run of words, the shop's name, a verb in German, a colon. */
const SHARED_FROM = /^[^:：]{0,80}?(?:ali ?express|אלי ?אקספרס|али ?экспресс?)(?:\s+(?:gefunden|entdeckt))?\s*[:：]\s*/i;
/** The app puts the price before the title, as in "US $4.99 53%OFF | Title". */
const SHARED_PRICE = /^(?:(?:[A-Z]{2,3}\s?)?[$€£₪₽]\s?\d[\d.,]*|\d[\d.,\s]*(?:[$€£₪₽]|(?:USD|EUR|GBP|ILS|RUB|руб)\.?)|(?:USD|EUR|GBP|ILS|RUB)\s?\d[\d.,]*)(?:\s*-?\s?\d{1,3}\s?%[^|]{0,20})?\s*\|\s*/i;

/** The product's name out of text shared from the AliExpress app; any other search comes back as typed. */
export function searchText(input: string): string {
  const typed = input.slice(0, MAX_TEXT).trim();
  return typed.replace(URL_IN_TEXT, ' ').replace(BARE_LINK, '$1 ').trim().replace(SHARED_FROM, '').replace(SHARED_PRICE, '').trim();
}
