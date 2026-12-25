import { xmlEncode } from './gmc-feed';
import { fullImage } from './img';
import { mailCopy } from './mail-copy';
import type { Pick } from './picks';
import { getRegion } from './regions';
import { SITE_NAME, SITE_URL } from './seo';
import { headlineTitle } from './titles';

/** One feed per Pinterest board, by region. */
export const PINTEREST_REGIONS = ['us', 'fr', 'es', 'it', 'de'] as const;
export type PinterestRegion = (typeof PINTEREST_REGIONS)[number];

interface FeedCopy {
  title: string;
  about: string;
  /** A pin stays up for years, so its price always carries the day it was recorded. */
  price: (price: string, day: string) => string;
  drop: (price: string, day: string, pct: number, days: number) => string;
  perDay: (n: string, usual: string | null) => string;
}

const COPY: Record<PinterestRegion, FeedCopy> = {
  us: {
    title: 'AliExpress finds, picked from daily price and order records',
    about: 'Products whose price fell below its usual level or that are selling well, from the prices and orders Shopli records every day.',
    price: (p, d) => `It cost ${p} on ${d}.`,
    drop: (p, d, pct, n) => `It cost ${p} on ${d}, ${pct}% below its usual price over the last ${n} days.`,
    perDay: (n, u) => `About ${n} are sold a day${u ? `, up from ${u} on a usual day` : ''}.`,
  },
  fr: {
    title: 'Trouvailles AliExpress, choisies d’après nos relevés quotidiens',
    about: 'Des produits passés sous leur prix habituel ou qui se vendent bien, d’après les prix et les commandes que Shopli relève chaque jour.',
    price: (p, d) => `Son prix était de ${p} le ${d.replace(/^1 /, '1er ')}.`,
    drop: (p, d, pct, n) => `Son prix était de ${p} le ${d.replace(/^1 /, '1er ')}, soit ${pct} % de moins que son prix habituel des ${n} derniers jours.`,
    perDay: (n, u) => `Il s’en vend environ ${n} par jour${u ? `, contre ${u} en temps normal` : ''}.`,
  },
  es: {
    title: 'Hallazgos de AliExpress, elegidos con nuestros registros diarios',
    about: 'Productos que han bajado de su precio habitual o que se venden bien, según los precios y pedidos que Shopli registra cada día.',
    price: (p, d) => `Costaba ${p} el ${d}.`,
    drop: (p, d, pct, n) => `Costaba ${p} el ${d}, un ${pct} % menos que su precio habitual de los últimos ${n} días.`,
    perDay: (n, u) => `Se venden unas ${n} unidades al día${u ? `, frente a ${u} en un día normal` : ''}.`,
  },
  it: {
    title: 'Scoperte su AliExpress, scelte dai nostri rilevamenti quotidiani',
    about: 'Prodotti scesi sotto il loro prezzo abituale o che si vendono bene, secondo i prezzi e gli ordini che Shopli registra ogni giorno.',
    price: (p, d) => `Costava ${p} ${itOn(d)}.`,
    drop: (p, d, pct, n) => `Costava ${p} ${itOn(d)}, il ${pct}% in meno rispetto al prezzo abituale degli ultimi ${n} giorni.`,
    perDay: (n, u) => `Se ne vendono circa ${n} al giorno${u ? `, contro ${u} in un giorno normale` : ''}.`,
  },
  de: {
    title: 'AliExpress-Fundstücke, ausgewählt nach täglichen Preisdaten',
    about: 'Produkte, die unter ihren üblichen Preis gefallen sind oder sich gut verkaufen, nach den Preisen und Bestellungen, die Shopli täglich erfasst.',
    price: (p, d) => `Der Preis lag am ${d} bei ${p}.`,
    drop: (p, d, pct, n) => `Der Preis lag am ${d} bei ${p}, ${pct} % unter dem üblichen Preis der letzten ${n} Tage.`,
    perDay: (n, u) => `Davon werden etwa ${n} am Tag verkauft${u ? `, an einem normalen Tag sind es ${u}` : ''}.`,
  },
};

function itOn(day: string): string {
  return /^(8|11) /.test(day) ? `l’${day}` : `il ${day}`;
}

/** The region a `/pinterest/<region>.xml` request asks for, or null. */
export function pinterestRegion(file: unknown): PinterestRegion | null {
  return PINTEREST_REGIONS.find((r) => file === `${r}.xml`) ?? null;
}

export function pinDescription(region: PinterestRegion, p: Pick): string {
  const { locale, currency } = getRegion(region);
  const c = COPY[region];
  const price = new Intl.NumberFormat(locale, { style: 'currency', currency: p.currency || currency }).format(p.price);
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(p.asOf));
  const count = (n: number) => Math.round(n).toLocaleString(locale);
  const facts =
    p.reason === 'price_drop'
      ? [c.drop(price, day, p.dropPct, p.spanDays)]
      : p.reason === 'surging'
        ? [c.price(price, day), c.perDay(count(p.recentPerDay), p.perDay >= 1 ? count(p.perDay) : null)]
        : [c.price(price, day), c.perDay(count(p.perDay), null)];
  return [...facts, mailCopy(region).disclosure].join(' ');
}

const text = (s: string) => xmlEncode(s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ''));

const imageType = (url: string) =>
  /\.png$/i.test(url) ? 'image/png' : /\.webp$/i.test(url) ? 'image/webp' : 'image/jpeg';

function pinItem(region: PinterestRegion, p: Pick): string {
  const image = fullImage(p.imageUrl);
  const link = `${SITE_URL}/${region}/product/${p.productId}?utm_source=pinterest&utm_medium=social`;
  return `    <item>
      <title>${text(headlineTitle(p.title))}</title>
      <link>${text(link)}</link>
      <guid isPermaLink="false">${text(`${region}-${p.productId}`)}</guid>
      <pubDate>${new Date(p.asOf).toUTCString()}</pubDate>
      <description>${text(pinDescription(region, p))}</description>
      <enclosure url="${text(image)}" type="${imageType(image)}" length="0"/>
      <media:content url="${text(image)}" type="${imageType(image)}" medium="image"/>
    </item>`;
}

/** The board's RSS 2.0 feed. With no picks it is a valid feed without items. */
export function buildPinterestFeed(region: PinterestRegion, picks: Pick[]): string {
  const c = COPY[region];
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${text(`${SITE_NAME}: ${c.title}`)}</title>
    <link>${SITE_URL}/${region}</link>
    <description>${text(c.about)}</description>
    <language>${getRegion(region).locale.toLowerCase()}</language>
${picks.filter((p) => p.imageUrl).map((p) => pinItem(region, p)).join('\n')}
  </channel>
</rss>
`;
}
