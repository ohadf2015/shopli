(function (root) {
  'use strict';

  const SITE = 'https://www.tryshopli.com';
  const DAYS = 14;
  const MIN_READINGS = 5;
  const SAME_PRICE = 0.02;
  const DAY_MS = 86400000;

  const COUNTRY_REGION = { US: 'us', GB: 'uk', UK: 'uk', FR: 'fr', DE: 'de', IT: 'it', ES: 'es', IL: 'il' };
  for (const c of 'AT BE BG HR CY CZ DK EE FI GR HU IE LV LT LU MT NL PL PT RO SK SI SE'.split(' ')) COUNTRY_REGION[c] = 'eu';
  const HOST_REGION = { he: 'il', de: 'de', fr: 'fr', it: 'it', es: 'es' };
  // Shopli's `ru` region is Israel in Russian, so a delivery to Russia has no recorded prices.
  /** The country each region's prices are read for. EU countries without a region of their own see the prices for France. */
  const REGION_AREA = { us: 'US', uk: 'GB', eu: 'FR', fr: 'FR', de: 'DE', it: 'IT', es: 'ES', il: 'IL' };

  function itemId(pathname) {
    const m = /\/item\/(?:[^/]*\D)?(\d{10,20})\.html/i.exec(pathname);
    return m ? m[1] : null;
  }

  /** Where the store says it delivers, from its own settings cookie; the store's address is the fallback. */
  function market(cookie, hostname) {
    const settings = /(?:^|;\s*)aep_usuc_f=([^;]*)/.exec(cookie || '');
    const country = settings && /(?:^|&)region=([A-Za-z]{2})(?:&|$)/.exec(settings[1]);
    if (country) {
      const code = country[1].toUpperCase();
      return { region: COUNTRY_REGION[code] || null, country: code };
    }
    const region = HOST_REGION[String(hostname).split('.')[0]] || 'us';
    return { region, country: REGION_AREA[region] };
  }

  function checkUrl(id, region, record) {
    return `${SITE}/api/products/price-check?product=${id}&region=${region}${record ? '' : '&watch=0'}`;
  }

  function productUrl(id, region) {
    return `${SITE}/${region}/product/${id}?utm_source=shopli-extension&utm_medium=extension`;
  }

  const isPrice = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0;

  /**
   * What the panel says, from one answer of the price check. Figures come only
   * from the days the chart draws, so the text and the picture cannot disagree.
   */
  function summarize(data, today) {
    const product = data && data.ok === true ? data.product : null;
    if (!product || !isPrice(product.price) || !/^[A-Z]{3}$/.test(product.currency) || !/^\d{10,20}$/.test(product.id)) return { kind: 'failed' };
    if (data.historyUnavailable || !Array.isArray(data.history)) return { kind: 'failed' };

    const now = Date.parse(today);
    const recorded = data.history.filter((p) => p && /^\d{4}-\d{2}-\d{2}$/.test(p.day) && isPrice(p.price) && p.day <= today);
    const recent = recorded.filter((p) => now - Date.parse(p.day) < DAYS * DAY_MS);
    const base = { id: product.id, currency: product.currency, latest: product.price };
    if (!recorded.length) return { kind: 'none', ...base };
    if (!recent.length) return { kind: 'older', ...base };

    const points = [...new Map(recent.filter((p) => p.day < today).map((p) => [p.day, { day: p.day, price: p.price }])).values()].sort((a, b) => (a.day < b.day ? -1 : 1));
    points.push({ day: today, price: product.price });
    const prices = points.map((p) => p.price);
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const figures = { ...base, points, low, high, readings: points.length };
    if (points.length < MIN_READINGS) return { kind: 'few', ...figures };
    if (high - low <= low * SAME_PRICE) return { kind: 'flat', ...figures };
    if (product.price <= low) return { kind: 'lowest', ...figures };
    if (product.price >= high) return { kind: 'highest', ...figures };
    return { kind: 'between', ...figures, abovePct: Math.max(1, Math.round((product.price / low - 1) * 100)) };
  }

  /** Chart positions: the x axis is always the full 14 days, and a small wobble stays small. */
  function plot(points, today, w, h, pad) {
    const end = Date.parse(today);
    const prices = points.map((p) => p.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const range = Math.max(max - min, ((max + min) / 2) * 0.2);
    const floor = (max + min) / 2 - range / 2;
    const dots = points.map((p) => ({
      x: pad + (1 - (end - Date.parse(p.day)) / ((DAYS - 1) * DAY_MS)) * (w - pad * 2),
      y: pad + (1 - (p.price - floor) / range) * (h - pad * 2),
    }));
    const lines = dots.slice(1).map((b, i) => ({
      from: dots[i],
      to: b,
      gap: Date.parse(points[i + 1].day) - Date.parse(points[i].day) > 3 * DAY_MS,
    }));
    return { dots, lines };
  }

  const api = { SITE, DAYS, REGION_AREA, itemId, market, checkUrl, productUrl, summarize, plot };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ShopliHistory = api;
})(globalThis);
