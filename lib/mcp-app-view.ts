import { SITE_URL } from './seo';
import { ALL_REGIONS } from './regions';
import { BASKET_COPY } from './basket';
import { verdictLabel } from './verdict';
import type { McpResource } from './mcp';

/**
 * MCP Apps view (the "UI over MCP" extension, protocol 2026-01-26), also read by
 * ChatGPT through its compatibility keys. A host that supports it shows this
 * HTML in a sandboxed frame beside the result of a tool that names it in
 * `_meta.ui.resourceUri`. One view draws every shopping result: a product grid
 * (search, alternatives, price drops), one product with its price line, a
 * side-by-side comparison, and an order list. Every buy button opens the
 * product's `buyUrl`, the affiliate /api/go redirect. From the grid a person can
 * select products and compare them or make an order list, which calls the
 * server's own tools. Hosts without MCP Apps read the JSON result as before.
 */
export const PRODUCT_CARDS_URI = 'ui://shopli/product-cards.html';

/** Tools whose results this view draws. */
export const VIEW_TOOLS = [
  'search_aliexpress_products',
  'search_products',
  'find_aliexpress_alternative',
  'get_price_drops',
  'check_aliexpress_price',
  'get_product',
  'compare_products',
  'prepare_order',
];

const IMAGE_ORIGINS = ['https://ae-pic-a1.aliexpress-media.com', 'https://*.aliexpress-media.com', 'https://*.alicdn.com'];
/** Where a buy button may land after Shopli's redirect, for hosts that vet outbound links. */
const REDIRECT_ORIGINS = [new URL(SITE_URL).origin, 'https://s.click.aliexpress.com', 'https://www.aliexpress.com', 'https://aliexpress.com'];

const VERDICT_KINDS = ['good', 'fair', 'wait', 'mixed', 'new'] as const;

/** Interface words. Buy wording and the cart explanation come from the wishlist basket so the site and the chat say the same thing. */
const WORDS = {
  en: {
    history: 'Price history', select: 'Select', selected: '{n} selected', compare: 'Compare', order: 'Order list', clear: 'Clear',
    back: 'Back', pick: "Shopli's pick", positive: '{n}% positive', orders: '{n} orders', perDay: '{n} orders a day',
    under: '{n}% under its usual price', usual: 'Usual price', lowest: 'Lowest seen', tracked: 'Tracked for {n} days',
    open: 'Open item {n}', opened: 'Opened', subtotal: 'Subtotal', taxFree: 'No Israeli VAT if these arrive in one parcel.',
    tax: 'Israeli VAT of about {n} if these arrive in one parcel.', empty: 'No products to show.', loading: 'Loading…',
    failed: 'That did not work here. Ask in the chat instead.', compareHint: 'Select 2 to 4 to compare.', qty: '{n} ×',
    footer: 'Prices from AliExpress for this region, recorded by Shopli. Shopli earns a commission on purchases through its links.',
  },
  he: {
    history: 'היסטוריית מחיר', select: 'בחירה', selected: '{n} נבחרו', compare: 'השוואה', order: 'רשימת הזמנה', clear: 'ניקוי',
    back: 'חזרה', pick: 'הבחירה של Shopli', positive: '{n}% משוב חיובי', orders: '{n} הזמנות', perDay: '{n} הזמנות ביום',
    under: '{n}% מתחת למחיר הרגיל שלו', usual: 'מחיר רגיל', lowest: 'הכי נמוך שנרשם', tracked: 'במעקב {n} ימים',
    open: 'פתיחת מוצר {n}', opened: 'נפתח', subtotal: 'סכום ביניים', taxFree: 'אין מע״מ אם הכול מגיע בחבילה אחת.',
    tax: 'מע״מ של בערך {n} אם הכול מגיע בחבילה אחת.', empty: 'אין מוצרים להציג.', loading: 'טוען…',
    failed: 'זה לא עבד כאן. אפשר לבקש את זה בצ׳אט.', compareHint: 'בחרו 2 עד 4 מוצרים להשוואה.', qty: '{n} ×',
    footer: 'המחירים מאליאקספרס לאזור הזה, כפי ש-Shopli רשמה אותם. Shopli מקבלת עמלה על רכישות דרך הקישורים שלה.',
  },
  ru: {
    history: 'История цены', select: 'Выбрать', selected: 'Выбрано: {n}', compare: 'Сравнить', order: 'Список заказа', clear: 'Сбросить',
    back: 'Назад', pick: 'Выбор Shopli', positive: '{n}% положительных отзывов', orders: 'Заказов: {n}', perDay: 'Заказов в день: {n}',
    under: 'На {n}% ниже обычной цены', usual: 'Обычная цена', lowest: 'Самая низкая цена', tracked: 'Отслеживается дней: {n}',
    open: 'Открыть товар {n}', opened: 'Открыто', subtotal: 'Итого', taxFree: 'Без НДС Израиля, если всё придёт одной посылкой.',
    tax: 'НДС Израиля около {n}, если всё придёт одной посылкой.', empty: 'Нет товаров для показа.', loading: 'Загрузка…',
    failed: 'Здесь это не сработало. Попросите об этом в чате.', compareHint: 'Выберите от 2 до 4 товаров для сравнения.', qty: '{n} ×',
    footer: 'Цены AliExpress для этого региона, записанные Shopli. Shopli получает комиссию с покупок по своим ссылкам.',
  },
};

const RU_VERDICTS: Record<(typeof VERDICT_KINDS)[number], string> = {
  good: 'Хорошее время для покупки',
  fair: 'Нормальная цена',
  wait: 'Дороже обычного',
  mixed: 'Покупатели расходятся во мнениях',
  new: 'Недавно в отслеживании',
};

function viewCopy() {
  const langs = Array.from(new Set(ALL_REGIONS.map((r) => r.lang)));
  const out: Record<string, Record<string, unknown>> = {};
  for (const lang of langs) {
    const words = { ...((WORDS as Record<string, (typeof WORDS)['en']>)[lang] || WORDS.en) } as Record<string, unknown>;
    const basket = BASKET_COPY[lang];
    out[lang] = {
      ...words,
      buy: basket.buyOne,
      how: basket.how,
      verdicts: Object.fromEntries(
        VERDICT_KINDS.map((k) => [k, lang === 'ru' ? RU_VERDICTS[k] : verdictLabel(k, lang === 'he' ? 'he' : 'en')])
      ),
    };
  }
  return out;
}

const REGION_LANG = Object.fromEntries(ALL_REGIONS.map((r) => [r.code, r.lang]));
const REGION_DIR = Object.fromEntries(ALL_REGIONS.map((r) => [r.code, r.direction]));

const CSS = `
  :root { color-scheme: light dark; --ink: #141414; --muted: #6b645c; --card: #fff; --soft: #fff4e4; --line: #e6dac6;
    --accent: oklch(71% 0.19 52); --accent-ink: #141414; --good: #0f7a3d; --good-bg: #ddf5e5; --warn: #8a4b00; --warn-bg: #fdebd0; }
  [data-theme="dark"] { --ink: #f4f1ec; --muted: #b4ada5; --card: #1f1c19; --soft: #2a2622; --line: #3a3632;
    --good: #7ee2a2; --good-bg: #173524; --warn: #ffc27a; --warn-bg: #3b2a14; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 4px; font: 14px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--ink); background: transparent; }
  button { font: inherit; cursor: pointer; }
  .note { color: var(--muted); font-size: 12px; margin: 8px 2px 0; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
  .card { position: relative; background: var(--card); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; }
  .card.on { outline: 2px solid var(--accent); outline-offset: -1px; }
  .img { width: 100%; aspect-ratio: 1; object-fit: cover; background: var(--soft); display: block; }
  .body { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
  .title { font-weight: 600; font-size: 13.5px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .price { font-weight: 800; font-size: 19px; letter-spacing: -0.01em; }
  .meta { color: var(--muted); font-size: 12px; }
  .badge { align-self: flex-start; font-size: 11.5px; font-weight: 700; padding: 3px 8px; border-radius: 999px; background: var(--soft); color: var(--ink); }
  .badge.good { background: var(--good-bg); color: var(--good); }
  .badge.wait, .badge.mixed { background: var(--warn-bg); color: var(--warn); }
  .actions { margin-top: auto; display: flex; flex-direction: column; gap: 6px; padding-top: 4px; }
  .buy { border: 0; border-radius: 10px; padding: 9px 10px; background: var(--accent); color: var(--accent-ink); font-weight: 700; }
  .buy:hover { filter: brightness(0.96); }
  .link { border: 0; background: none; padding: 2px 0; color: var(--muted); font-size: 12.5px; text-decoration: underline; text-underline-offset: 2px; }
  .sel { position: absolute; top: 8px; inset-inline-end: 8px; border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 999px; padding: 3px 10px; font-size: 12px; font-weight: 600; }
  .card.on .sel { background: var(--ink); color: var(--card); border-color: var(--ink); }
  .bar { position: sticky; bottom: 0; margin-top: 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 14px; background: var(--ink); color: var(--card); }
  .bar .grow { flex: 1; font-weight: 600; font-size: 13px; }
  .bar button { border: 0; border-radius: 9px; padding: 7px 12px; font-weight: 700; background: var(--accent); color: var(--accent-ink); }
  .bar button.ghost { background: transparent; color: var(--card); border: 1px solid currentColor; }
  .bar button:disabled { opacity: 0.45; cursor: default; }
  .one { display: grid; grid-template-columns: minmax(120px, 200px) 1fr; gap: 16px; background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 14px; }
  .one .img { border-radius: 12px; }
  @media (max-width: 460px) { .one { grid-template-columns: 1fr; } }
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; }
  .stat { background: var(--soft); border-radius: 10px; padding: 8px 10px; }
  .stat b { display: block; font-size: 15px; }
  .stat span { color: var(--muted); font-size: 11.5px; }
  .spark { width: 100%; height: 64px; display: block; }
  .spark path.line { fill: none; stroke: var(--accent); stroke-width: 2; }
  .spark path.area { fill: var(--accent); opacity: 0.12; }
  .spark circle { fill: var(--accent); }
  .reason { font-size: 13px; }
  .cmp { display: grid; gap: 10px; }
  .cmp .grid { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
  .pickline { font-size: 12px; font-weight: 700; color: var(--good); }
  table { width: 100%; border-collapse: collapse; background: var(--card); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; font-size: 12.5px; }
  th, td { text-align: start; padding: 7px 10px; border-top: 1px solid var(--line); vertical-align: top; }
  tr:first-child th, tr:first-child td { border-top: 0; }
  th { color: var(--muted); font-weight: 600; width: 22%; }
  td.best { font-weight: 700; color: var(--good); }
  .steps { display: flex; flex-direction: column; gap: 8px; }
  .step { display: grid; grid-template-columns: 28px 56px 1fr auto; gap: 10px; align-items: center; background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 8px 10px; }
  .step.next { border-color: var(--accent); }
  .num { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: var(--soft); font-weight: 700; font-size: 12px; }
  .step.done .num { background: var(--good-bg); color: var(--good); }
  .thumb { width: 56px; height: 56px; border-radius: 8px; object-fit: cover; background: var(--soft); }
  .step .buy { padding: 7px 12px; white-space: nowrap; }
  .step.done .buy { background: var(--soft); color: var(--muted); }
  .total { display: flex; justify-content: space-between; font-weight: 800; font-size: 16px; padding: 4px 2px; }
  .head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
  .head .link { font-size: 13px; }
`;

// Plain ES5 so it runs in any host frame; built with textContent only, never innerHTML.
const SCRIPT = `
(function () {
  var SITE = ${JSON.stringify(SITE_URL)};
  var COPY = ${JSON.stringify(viewCopy())};
  var REGION_LANG = ${JSON.stringify(REGION_LANG)};
  var REGION_DIR = ${JSON.stringify(REGION_DIR)};
  var root = document.getElementById('root');
  var nextId = 1, pending = {}, region = 'us', T = COPY.en, selected = [], history = [], lastData = null;

  function send(msg) { window.parent.postMessage(msg, '*'); }
  function request(method, params, ms) {
    var id = nextId++;
    send({ jsonrpc: '2.0', id: id, method: method, params: params });
    return new Promise(function (resolve) {
      pending[id] = resolve;
      setTimeout(function () { if (pending[id]) { delete pending[id]; resolve({ timeout: true }); } }, ms || 4000);
    });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  function t(key, n) { return String(T[key] || COPY.en[key] || '').replace('{n}', n); }
  function resize() { send({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { height: document.documentElement.scrollHeight } }); }
  function applyTheme(ctx) {
    var dark = ctx && ctx.theme ? ctx.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
  function money(n, currency) {
    var v = Number(n);
    if (!isFinite(v)) return '';
    try { return new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency: currency }).format(v); }
    catch (e) { return v.toFixed(2) + ' ' + currency; }
  }
  function count(n) { try { return Number(n).toLocaleString(document.documentElement.lang || 'en'); } catch (e) { return String(n); } }

  // Only Shopli's own pages and its /api/go buy redirect are ever opened.
  function openLink(url) {
    if (typeof url !== 'string' || url.indexOf(SITE + '/') !== 0) return;
    if (window.openai && typeof window.openai.openExternal === 'function') {
      try { window.openai.openExternal({ href: url }); return; } catch (e) {}
    }
    request('ui/open-link', { url: url }).then(function (res) {
      if (res && res.error) window.open(url, '_blank', 'noopener');
    });
  }
  function callTool(name, args) {
    root.appendChild(el('p', 'note', t('loading')));
    resize();
    var done = function (result) {
      if (result && !result.isError && (result.structuredContent || result.content)) { history.push(lastData); render(result, true); return; }
      var text = name === 'compare_products' ? 'Compare these Shopli products: ' : 'Make a Shopli order list for: ';
      request('ui/message', { role: 'user', content: [{ type: 'text', text: text + args.products.join(', ') + ' (region ' + region + ')' }] }, 3000)
        .then(function (res) { if (!res || res.error || res.timeout) { root.appendChild(el('p', 'note', t('failed'))); resize(); } });
    };
    if (window.openai && typeof window.openai.callTool === 'function') {
      window.openai.callTool(name, args).then(done, function () { done(null); });
      return;
    }
    request('tools/call', { name: name, arguments: args }, 25000).then(function (res) { done(res && res.result); });
  }

  function setRegion(code) {
    if (code && REGION_LANG[code]) region = code;
    var lang = REGION_LANG[region] || 'en';
    T = COPY[lang] || COPY.en;
    document.documentElement.lang = lang;
    document.documentElement.dir = REGION_DIR[region] || 'ltr';
  }

  function image(url, cls) {
    var img = el('img', cls);
    if (typeof url === 'string' && url.indexOf('https://') === 0) img.src = url;
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    return img;
  }
  function verdictBadge(v) {
    if (!v || !v.kind) return null;
    return el('span', 'badge ' + v.kind, (T.verdicts && T.verdicts[v.kind]) || v.label);
  }
  function buyButton(p, label) {
    var b = el('button', 'buy', label || T.buy);
    b.type = 'button';
    if (!p.buyUrl) b.disabled = true;
    b.addEventListener('click', function () { openLink(p.buyUrl); });
    return b;
  }
  function historyLink(p) {
    var b = el('button', 'link', t('history'));
    b.type = 'button';
    b.addEventListener('click', function () { openLink(p.url); });
    return b;
  }
  function metaLine(p) {
    var bits = [];
    if (p.rating) bits.push(t('positive', p.rating));
    if (p.ordersPerDay) bits.push(t('perDay', count(p.ordersPerDay)));
    else if (p.totalOrders) bits.push(t('orders', count(p.totalOrders)));
    return bits.length ? el('div', 'meta', bits.join(' · ')) : null;
  }

  function card(p, opts) {
    var c = el('div', 'card');
    c.appendChild(image(p.imageUrl, 'img'));
    var body = el('div', 'body');
    var title = el('div', 'title', p.title);
    title.dir = 'auto';
    body.appendChild(title);
    body.appendChild(el('div', 'price', money(p.price, p.currency)));
    if (p.pctUnderUsual) body.appendChild(el('span', 'badge good', t('under', Math.round(p.pctUnderUsual))));
    else { var vb = verdictBadge(p.verdict); if (vb) body.appendChild(vb); }
    var m = metaLine(p); if (m) body.appendChild(m);
    if (opts && opts.isPick) body.appendChild(el('div', 'pickline', T.pick));
    var actions = el('div', 'actions');
    actions.appendChild(buyButton(p));
    actions.appendChild(historyLink(p));
    body.appendChild(actions);
    c.appendChild(body);
    if (opts && opts.selectable && p.id) {
      var s = el('button', 'sel', t('select'));
      s.type = 'button';
      s.setAttribute('aria-pressed', 'false');
      var sync = function () {
        var on = selected.indexOf(p.id) >= 0;
        c.className = on ? 'card on' : 'card';
        s.setAttribute('aria-pressed', on ? 'true' : 'false');
      };
      s.addEventListener('click', function () {
        var i = selected.indexOf(p.id);
        if (i >= 0) selected.splice(i, 1); else if (selected.length < 10) selected.push(p.id);
        sync(); drawBar();
      });
      sync();
      c.appendChild(s);
    }
    return c;
  }

  var bar = null;
  function drawBar() {
    if (!bar) return;
    bar.textContent = '';
    if (!selected.length) { bar.style.display = 'none'; resize(); return; }
    bar.style.display = 'flex';
    bar.appendChild(el('span', 'grow', selected.length >= 2 && selected.length <= 4 ? t('selected', selected.length) : t('selected', selected.length) + '. ' + t('compareHint')));
    var cmp = el('button', null, t('compare'));
    cmp.disabled = selected.length < 2 || selected.length > 4;
    cmp.addEventListener('click', function () { callTool('compare_products', { products: selected.slice(), region: region }); });
    var ord = el('button', null, t('order'));
    ord.addEventListener('click', function () { callTool('prepare_order', { products: selected.slice(), region: region }); });
    var clr = el('button', 'ghost', t('clear'));
    clr.addEventListener('click', function () { selected = []; render({ structuredContent: lastData }); });
    bar.appendChild(cmp); bar.appendChild(ord); bar.appendChild(clr);
    resize();
  }

  function sparkline(points) {
    var prices = (points || []).map(function (p) { return Number(p.price); }).filter(function (n) { return isFinite(n) && n > 0; });
    if (prices.length < 2) return null;
    var w = 300, h = 64, pad = 4, min = Math.min.apply(null, prices), max = Math.max.apply(null, prices), span = max - min || 1;
    var xy = prices.map(function (v, i) { return [pad + (i * (w - 2 * pad)) / (prices.length - 1), pad + (h - 2 * pad) * (1 - (v - min) / span)]; });
    var d = xy.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'spark');
    svg.setAttribute('aria-hidden', 'true');
    var area = document.createElementNS(ns, 'path');
    area.setAttribute('class', 'area');
    area.setAttribute('d', d + ' L' + xy[xy.length - 1][0].toFixed(1) + ' ' + h + ' L' + xy[0][0].toFixed(1) + ' ' + h + ' Z');
    var line = document.createElementNS(ns, 'path');
    line.setAttribute('class', 'line');
    line.setAttribute('d', d);
    var dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', xy[xy.length - 1][0]); dot.setAttribute('cy', xy[xy.length - 1][1]); dot.setAttribute('r', 3.5);
    svg.appendChild(area); svg.appendChild(line); svg.appendChild(dot);
    return svg;
  }

  function renderOne(p, points) {
    var box = el('div', 'one');
    box.appendChild(image(p.imageUrl, 'img'));
    var body = el('div', 'body');
    body.style.padding = '0';
    var title = el('div', 'title', p.title); title.dir = 'auto'; body.appendChild(title);
    body.appendChild(el('div', 'price', money(p.price, p.currency)));
    var vb = verdictBadge(p.verdict); if (vb) body.appendChild(vb);
    var v = p.verdict || {};
    if (v.reason && (document.documentElement.lang || 'en') === 'en') body.appendChild(el('div', 'reason', v.reason));
    var spark = sparkline(points); if (spark) body.appendChild(spark);
    var stats = el('div', 'stats');
    function stat(value, label) { if (value == null || value === '') return; var s = el('div', 'stat'); s.appendChild(el('b', null, value)); s.appendChild(el('span', null, label)); stats.appendChild(s); }
    if (v.usualPrice) stat(money(v.usualPrice, p.currency), t('usual'));
    if (v.lowestSeen) stat(money(v.lowestSeen, p.currency), t('lowest'));
    if (v.daysTracked) stat(t('tracked', v.daysTracked), '');
    if (stats.childNodes.length) body.appendChild(stats);
    var m = metaLine(p); if (m) body.appendChild(m);
    var actions = el('div', 'actions');
    actions.appendChild(buyButton(p));
    actions.appendChild(historyLink(p));
    body.appendChild(actions);
    box.appendChild(body);
    root.appendChild(box);
  }

  function renderCompare(data) {
    var wrap = el('div', 'cmp');
    var pickId = data.pick && data.pick.id;
    var grid = el('div', 'grid');
    data.products.forEach(function (p) { grid.appendChild(card(p, { isPick: p.id === pickId })); });
    wrap.appendChild(grid);
    if (data.comparison && data.comparison.length) {
      var table = el('table');
      data.comparison.forEach(function (row) {
        var tr = el('tr');
        tr.appendChild(el('th', null, row.label));
        (row.values || []).forEach(function (val, i) {
          var p = data.products[i];
          var td = el('td', p && row.bestProductId === p.id ? 'best' : null, val);
          td.dir = 'auto';
          tr.appendChild(td);
        });
        table.appendChild(tr);
      });
      wrap.appendChild(table);
    }
    root.appendChild(wrap);
  }

  function renderOrder(data) {
    var opened = {};
    var list = el('div', 'steps');
    function draw() {
      list.textContent = '';
      var next = -1;
      data.items.forEach(function (p, i) { if (next < 0 && !opened[p.id]) next = i; });
      data.items.forEach(function (p, i) {
        var row = el('div', 'step' + (opened[p.id] ? ' done' : i === next ? ' next' : ''));
        row.appendChild(el('span', 'num', opened[p.id] ? '✓' : p.step));
        row.appendChild(image(p.imageUrl, 'thumb'));
        var mid = el('div');
        var title = el('div', 'title', p.title); title.dir = 'auto'; mid.appendChild(title);
        mid.appendChild(el('div', 'meta', (p.quantity > 1 ? t('qty', p.quantity) + ' ' : '') + money(p.price, p.currency)));
        row.appendChild(mid);
        var b = buyButton(p, opened[p.id] ? t('opened') : t('open', p.step));
        b.addEventListener('click', function () { opened[p.id] = true; draw(); });
        row.appendChild(b);
        list.appendChild(row);
      });
      resize();
    }
    draw();
    root.appendChild(el('p', 'meta', T.how));
    root.appendChild(list);
    var total = el('div', 'total');
    total.appendChild(el('span', null, t('subtotal')));
    total.appendChild(el('span', null, money(data.subtotal, data.currency)));
    root.appendChild(total);
    if (data.israelTax) root.appendChild(el('p', 'meta', data.israelTax.exempt ? t('taxFree') : t('tax', money(data.israelTax.vatIls, 'ILS'))));
  }

  function render(result, pushed) {
    var data = result && result.structuredContent;
    if (!data && result && result.content && result.content[0] && result.content[0].type === 'text') {
      try { data = JSON.parse(result.content[0].text); } catch (e) { data = null; }
    }
    if (!pushed && !result.fromBack) history = [];
    lastData = data;
    root.textContent = '';
    bar = null;
    setRegion(data && data.region);
    if (history.length) {
      var head = el('div', 'head');
      var back = el('button', 'link', '← ' + t('back'));
      back.type = 'button';
      back.addEventListener('click', function () { var prev = history.pop(); render({ structuredContent: prev, fromBack: true }); });
      head.appendChild(back);
      root.appendChild(head);
    }
    if (!data || data.ok === false) {
      root.appendChild(el('p', 'note', (data && data.message) || t('empty')));
      resize();
      return;
    } else if (data.comparison && data.products) {
      renderCompare(data);
    } else if (data.items && data.howToBuy) {
      renderOrder(data);
    } else if (data.product) {
      renderOne(data.product, data.priceHistory);
    } else if ((data.products && data.products.length) || (data.picks && data.picks.length)) {
      var items = data.products || data.picks;
      var grid = el('div', 'grid');
      items.forEach(function (p) { grid.appendChild(card(p, { selectable: true })); });
      root.appendChild(grid);
      bar = el('div', 'bar');
      root.appendChild(bar);
      selected = selected.filter(function (id) { return items.some(function (p) { return p.id === id; }); });
      drawBar();
    } else {
      root.appendChild(el('p', 'note', t('empty')));
    }
    root.appendChild(el('p', 'note', t('footer')));
    resize();
  }

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    var m = event.data;
    if (!m || m.jsonrpc !== '2.0') return;
    if (m.id != null && !m.method && pending[m.id]) { var r = pending[m.id]; delete pending[m.id]; r(m); return; }
    if (m.method === 'ui/notifications/tool-result') render(m.params || {});
    else if (m.method === 'ui/notifications/host-context-changed') applyTheme(m.params);
    else if (m.method && m.id != null) send({ jsonrpc: '2.0', id: m.id, result: {} });
  });
  // ChatGPT also hands the result over on window.openai.
  window.addEventListener('openai:set_globals', function () {
    if (window.openai && window.openai.toolOutput && !lastData) render({ structuredContent: window.openai.toolOutput });
  });

  applyTheme(null);
  if (window.openai && window.openai.toolOutput) render({ structuredContent: window.openai.toolOutput });
  request('ui/initialize', {
    protocolVersion: '2026-01-26',
    appInfo: { name: 'shopli-product-cards', version: '2.0.0' },
    appCapabilities: {}
  }).then(function (res) {
    applyTheme(res && res.result && res.result.hostContext);
    send({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
  });
})();
`;

/** The view's HTML. Exported so tests and the preview page can load it with sample results. */
export const PRODUCT_CARDS_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shopli</title>
<style>${CSS}</style>
</head>
<body>
<div id="root" class="note"></div>
<script>${SCRIPT}</script>
</body>
</html>
`;

const DESCRIPTION =
  'Shopli shopping cards: AliExpress products with price, buyer rating, orders and Shopli\'s price verdict, a buy button on the affiliate link, a price line for one product, side-by-side comparisons and a step-by-step order list.';

export const PRODUCT_CARDS_VIEW: McpResource = {
  uri: PRODUCT_CARDS_URI,
  name: 'product-cards',
  title: 'Shopli shopping cards',
  description: DESCRIPTION,
  mimeType: 'text/html;profile=mcp-app',
  text: PRODUCT_CARDS_HTML,
  _meta: {
    ui: { csp: { resourceDomains: IMAGE_ORIGINS, connectDomains: [] }, domain: SITE_URL, prefersBorder: false },
    // ChatGPT reads these names; the standard `ui` block above is what other hosts read.
    'openai/widgetDomain': SITE_URL,
    'openai/widgetDescription': DESCRIPTION,
    'openai/widgetPrefersBorder': false,
    'openai/widgetCSP': { resource_domains: IMAGE_ORIGINS, connect_domains: [], redirect_domains: REDIRECT_ORIGINS },
  },
};

/** Tool `_meta` that points a host at the view, with ChatGPT's alias and status lines. */
export function viewMeta(invoking: string, invoked: string, callableFromView = false) {
  return {
    ui: { resourceUri: PRODUCT_CARDS_URI },
    'openai/outputTemplate': PRODUCT_CARDS_URI,
    'openai/toolInvocation/invoking': invoking,
    'openai/toolInvocation/invoked': invoked,
    ...(callableFromView ? { 'openai/widgetAccessible': true } : {}),
  };
}
