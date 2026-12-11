/**
 * Reads an affiliate network's CSV product feed into offers.
 *
 * Awin (Create-a-Feed) and Admitad (CSV export) name their columns
 * differently; both are mapped here. Rows without a name, an https link, a
 * positive price or a currency are dropped, as are rows the feed marks out of
 * stock. The link is kept exactly as the network wrote it, because it carries
 * the affiliate tracking.
 */

export interface FeedOffer {
  offerId: string;
  title: string;
  url: string;
  price: number;
  currency: string;
  imageUrl: string;
  category: string;
}

const COLUMNS: Record<keyof FeedOffer | 'inStock', string[]> = {
  offerId: ['aw_product_id', 'merchant_product_id', 'product_id', 'id', 'offer_id', 'sku'],
  title: ['product_name', 'name', 'title', 'model'],
  url: ['aw_deep_link', 'deep_link', 'url', 'link', 'product_url', 'affiliate_link'],
  price: ['search_price', 'sale_price', 'price', 'store_price', 'display_price'],
  currency: ['currency', 'currencyid', 'currency_id', 'currency_code'],
  imageUrl: ['merchant_image_url', 'aw_image_url', 'large_image', 'picture', 'image_link', 'image_url', 'image'],
  category: ['merchant_category', 'category_name', 'category', 'product_type', 'categoryid'],
  inStock: ['in_stock', 'available', 'availability', 'stock_status'],
};

const norm = (h: string) => h.trim().toLowerCase().replace(/^﻿/, '').replace(/[\s-]+/g, '_');

export function headerMap(header: string[]): Partial<Record<keyof typeof COLUMNS, number>> {
  const names = header.map(norm);
  const out: Partial<Record<keyof typeof COLUMNS, number>> = {};
  for (const key of Object.keys(COLUMNS) as Array<keyof typeof COLUMNS>) {
    for (const want of COLUMNS[key]) {
      const at = names.indexOf(want);
      if (at >= 0) {
        out[key] = at;
        break;
      }
    }
  }
  return out;
}

/** "12.99", "12,99", "12.99 USD", "$12.99": the number, or NaN. */
export function parsePrice(raw: string): number {
  const m = /(\d+(?:[.,]\d+)*)/.exec(raw || '');
  if (!m) return NaN;
  let s = m[1];
  // "1.299,50" and "1,299.50": the last separator is the decimal point.
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  return Number(s);
}

const OUT_OF_STOCK = /^(0|no|false|out[ _]of[ _]stock|outofstock|n)$/i;

function httpsUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export function rowToOffer(cells: string[], map: ReturnType<typeof headerMap>): FeedOffer | null {
  const get = (k: keyof typeof COLUMNS) => (map[k] == null ? '' : (cells[map[k] as number] ?? '').trim());
  const title = get('title').replace(/\s+/g, ' ');
  const url = httpsUrl(get('url'));
  const price = parsePrice(get('price'));
  const currency = (get('currency') || (/[A-Z]{3}/.exec(get('price'))?.[0] ?? '')).toUpperCase();
  const stock = get('inStock');
  if (!title || !url || !(price > 0) || !/^[A-Z]{3}$/.test(currency)) return null;
  if (stock && OUT_OF_STOCK.test(stock)) return null;
  const offerId = (get('offerId') || url).slice(0, 200);
  return {
    offerId,
    title: title.slice(0, 300),
    url,
    price: Math.round(price * 100) / 100,
    currency,
    imageUrl: httpsUrl(get('imageUrl')) || '',
    category: get('category').slice(0, 200),
  };
}

function detectDelimiter(headerLine: string): string {
  const counts = [',', '\t', '|', ';'].map((d) => [d, headerLine.split(d).length] as const);
  return counts.sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * Streaming CSV reader: feed it text in any chunk sizes, get one call per
 * offer. Handles quoted cells, doubled quotes and line breaks inside quotes.
 */
export function createFeedReader(onOffer: (o: FeedOffer) => boolean | void) {
  let buf = '';
  let header: string[] | null = null;
  let map: ReturnType<typeof headerMap> = {};
  let delim = ',';
  let stopped = false;
  let rows = 0;
  let kept = 0;

  function parseRecords(final: boolean) {
    let i = 0;
    let cell = '';
    let cells: string[] = [];
    let quoted = false;
    let start = 0;
    while (i < buf.length && !stopped) {
      if (!header && start === 0 && i === 0) {
        const nl = buf.indexOf('\n');
        if (nl < 0 && !final) return;
        delim = detectDelimiter(nl < 0 ? buf : buf.slice(0, nl));
      }
      const ch = buf[i];
      if (quoted) {
        if (ch === '"') {
          if (buf[i + 1] === '"') {
            cell += '"';
            i += 2;
            continue;
          }
          if (i + 1 >= buf.length && !final) break;
          quoted = false;
        } else cell += ch;
        i++;
        continue;
      }
      if (ch === '"' && cell === '') {
        quoted = true;
      } else if (ch === delim) {
        cells.push(cell);
        cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && buf[i + 1] === '\n') i++;
        cells.push(cell);
        emit(cells);
        cells = [];
        cell = '';
        start = i + 1;
      } else cell += ch;
      i++;
    }
    if (final && !stopped && (cell !== '' || cells.length)) {
      cells.push(cell);
      emit(cells);
      start = buf.length;
    }
    buf = buf.slice(start);
  }

  function emit(cells: string[]) {
    if (cells.length === 1 && cells[0] === '') return;
    if (!header) {
      header = cells;
      map = headerMap(header);
      return;
    }
    rows++;
    const offer = rowToOffer(cells, map);
    if (offer) {
      kept++;
      if (onOffer(offer) === false) stopped = true;
    }
  }

  return {
    push(text: string) {
      if (stopped) return;
      buf += text;
      parseRecords(false);
    },
    end() {
      if (!stopped) parseRecords(true);
      return { rows, kept, columns: map };
    },
    get stopped() {
      return stopped;
    },
  };
}
