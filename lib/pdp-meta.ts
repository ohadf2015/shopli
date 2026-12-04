import type { SearchProduct } from './aliexpress';
import { buildPdpDescription } from './pdp';

type Copy = { price: (t: string, p: string) => string; shipping: string };

const COPY: Record<string, Copy> = {
  de: {
    price: (t, p) => `${t} für ${p}.`,
    shipping: 'Die Versandkosten zeigt AliExpress an der Kasse.',
  },
  fr: {
    price: (t, p) => `${t} à ${p}.`,
    shipping: 'Les frais de livraison s’affichent au paiement sur AliExpress.',
  },
  es: {
    price: (t, p) => `${t} por ${p}.`,
    shipping: 'AliExpress muestra el envío al pagar.',
  },
  it: {
    price: (t, p) => `${t} a ${p}.`,
    shipping: 'Le spese di spedizione compaiono alla cassa di AliExpress.',
  },
  ru: {
    price: (t, p) => `${t} за ${p}.`,
    shipping: 'Стоимость доставки AliExpress покажет при оформлении заказа.',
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
  parts.push(copy.shipping);
  return parts.join(' ');
}
