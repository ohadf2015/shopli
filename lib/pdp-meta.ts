import type { SearchProduct } from './aliexpress';
import { buildPdpDescription } from './pdp';

type Copy = { price: (t: string, p: string) => string; off: (d: string, was: string) => string; shipping: string };

const COPY: Record<string, Copy> = {
  de: {
    price: (t, p) => `${t} für ${p}.`,
    off: (d, was) => `${d} unter dem Listenpreis des Verkäufers (${was}).`,
    shipping: 'Die Versandkosten zeigt AliExpress an der Kasse.',
  },
  fr: {
    price: (t, p) => `${t} à ${p}.`,
    off: (d, was) => `${d} sous le prix affiché par le vendeur (${was}).`,
    shipping: 'Les frais de livraison s’affichent au paiement sur AliExpress.',
  },
  es: {
    price: (t, p) => `${t} por ${p}.`,
    off: (d, was) => `Un ${d} menos que el precio de lista del vendedor (${was}).`,
    shipping: 'AliExpress muestra el envío al pagar.',
  },
  it: {
    price: (t, p) => `${t} a ${p}.`,
    off: (d, was) => `${d} in meno del prezzo di listino del venditore (${was}).`,
    shipping: 'Le spese di spedizione compaiono alla cassa di AliExpress.',
  },
  ru: {
    price: (t, p) => `${t} за ${p}.`,
    off: (d, was) => `На ${d} ниже цены продавца (${was}).`,
    shipping: 'Стоимость доставки AliExpress покажет при оплате.',
  },
};

const TITLE_ROOM = 70;

function shortTitle(title: string): string {
  const t = title.trim().replace(/\s+/g, ' ');
  if (t.length <= TITLE_ROOM) return t;
  const cut = t.slice(0, TITLE_ROOM);
  return cut.slice(0, cut.lastIndexOf(' ') > TITLE_ROOM / 2 ? cut.lastIndexOf(' ') : TITLE_ROOM).replace(/[,;:\-–]+$/, '') + '…';
}

/** Search-result description in the page's language; the title is cut short so the price survives the 160-character clamp. */
export function buildPdpMetaDescription(p: SearchProduct, lang: string): string {
  const copy = COPY[lang];
  if (!copy) return buildPdpDescription(p, lang === 'he');
  const money = (n: number) => new Intl.NumberFormat(lang, { style: 'currency', currency: p.currency }).format(n);
  const parts = [copy.price(shortTitle(p.title), money(p.price))];
  if (p.originalPrice && p.originalPrice > p.price && p.discount) parts.push(copy.off(p.discount, money(p.originalPrice)));
  parts.push(copy.shipping);
  return parts.join(' ');
}
