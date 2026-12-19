(function () {
  'use strict';

  const H = globalThis.ShopliHistory;
  const t = (key, ...subs) => chrome.i18n.getMessage(key, subs.map(String));
  // The language of the texts, which is English when the browser's own language has none.
  const lang = t('lang');
  const CHART = { w: 268, h: 84, pad: 8 };

  const css = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; }
    .box { position: fixed; bottom: 16px; z-index: 2147483000; width: 300px; padding: 14px 16px 12px; background: #fff; color: #141414;
      border: 1px solid #d9d2c5; border-radius: 12px; box-shadow: 0 6px 20px rgba(20, 20, 20, .16);
      font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; text-align: start; }
    .left { left: 16px; } .right { right: 16px; }
    button svg, header svg { flex: none; }
    .box.small { width: auto; max-width: 300px; padding: 0; border-radius: 10px; }
    header { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
    h2 { flex: 1; font-size: 13px; font-weight: 600; }
    .lead { font-size: 16px; font-weight: 650; line-height: 1.3; text-wrap: pretty; }
    .market { margin-top: 4px; color: #5d5a54; font-size: 12px; }
    svg.chart { display: block; width: 100%; height: auto; margin: 10px 0 2px; direction: ltr; }
    .axis { display: flex; justify-content: space-between; direction: ltr; color: #5d5a54; font-size: 11px; }
    dl { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; margin-top: 10px; }
    dt { color: #5d5a54; } dd { text-align: end; font-variant-numeric: tabular-nums; font-weight: 600; }
    button { font: inherit; color: inherit; cursor: pointer; }
    .icon { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px; background: none; }
    .icon:hover { background: #f4efe5; }
    .open { display: flex; align-items: center; gap: 8px; padding: 9px 12px; border: 0; border-radius: 10px; background: none; font-size: 13px; text-align: start; }
    .action { margin-top: 12px; padding: 8px 12px; border: 1px solid #141414; border-radius: 8px; background: #fff; font-weight: 600; }
    .action:hover { background: #f4efe5; } .action:disabled { opacity: .55; cursor: default; }
    a { display: inline-block; margin-top: 12px; color: #a63f00; font-weight: 600; text-underline-offset: 2px; }
    .note { margin-top: 10px; padding-top: 8px; border-top: 1px solid #ece6da; color: #5d5a54; font-size: 11px; }
    :focus-visible { outline: 2px solid #a63f00; outline-offset: 2px; }
  `;

  function el(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter((c) => c != null));
    return node;
  }

  function svg(tag, attrs, ...children) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    node.append(...children);
    return node;
  }

  const logo = () =>
    svg('svg', { viewBox: '0 0 32 32', width: 20, height: 20, 'aria-hidden': 'true' },
      svg('rect', { width: 32, height: 32, rx: 6, fill: '#F97316' }),
      svg('path', { d: 'M9 12h14l-2 12H11L9 12z', fill: '#fff' }),
      svg('path', { d: 'M12 12c0-3 1-5 4-5s4 2 4 5', stroke: '#fff', 'stroke-width': 2, fill: 'none' }),
      svg('circle', { cx: 16, cy: 17, r: 3, fill: '#F97316' }));

  const money = (n, currency) => new Intl.NumberFormat(lang, { style: 'currency', currency }).format(n);
  const shortDay = (day) => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(day));
  const area = (code) => {
    try {
      return new Intl.DisplayNames([lang], { type: 'region' }).of(code) || code;
    } catch {
      return code;
    }
  };

  function chart(s, today, lead) {
    const { w, h, pad } = CHART;
    const { dots, lines } = H.plot(s.points, today, w, h, pad);
    const node = svg('svg', { class: 'chart', viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': lead });
    for (const l of lines) {
      node.append(svg('line', { x1: l.from.x, y1: l.from.y, x2: l.to.x, y2: l.to.y, stroke: '#141414', 'stroke-width': 1.75, 'stroke-linecap': 'round', ...(l.gap ? { 'stroke-dasharray': '2 5', opacity: 0.5 } : {}) }));
    }
    dots.forEach((d, i) => {
      const last = i === dots.length - 1;
      node.append(svg('circle', { cx: d.x, cy: d.y, r: last ? 4.5 : 2.25, fill: last ? '#c2500a' : '#141414' }));
    });
    const first = new Date(Date.parse(today) - (H.DAYS - 1) * 86400000).toISOString().slice(0, 10);
    return [node, el('div', { className: 'axis' }, el('span', { textContent: shortDay(first) }), el('span', { textContent: shortDay(today) }))];
  }

  const LEADS = {
    lowest: () => t('lowest'),
    highest: () => t('highest'),
    flat: () => t('flat'),
    between: (s) => t('between', s.abovePct),
    few: (s) => t('few', s.readings),
    none: () => t('none'),
    older: () => t('older'),
    recording: () => t('recording'),
    full: () => t('full'),
    missing: (s) => t('missing', area(s.country)),
    uncovered: (s) => t('uncovered', area(s.country)),
    failed: () => t('failed'),
  };

  let shown = null;
  let open = false;
  const host = document.createElement('shopli-price-history');
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  shadow.adoptedStyleSheets = [sheet];

  function render(s, focus) {
    shown = s;
    const lead = LEADS[s.kind](s);
    // The buy box sits at the end of the line, so the panel takes the start.
    const side = getComputedStyle(document.body).direction === 'rtl' ? 'right' : 'left';
    const toggle = (to) => { open = to; render(shown, true); };
    let box;
    if (!open) {
      const button = el('button', { className: 'open', type: 'button', onclick: () => toggle(true) }, logo(), el('span', { textContent: lead }));
      button.setAttribute('aria-expanded', 'false');
      box = el('section', { className: `box small ${side}` }, button);
    } else {
      const close = el('button', { className: 'icon', type: 'button', title: t('minimise'), onclick: () => toggle(false) },
        svg('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true' }, svg('path', { d: 'M3 8h10', stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round' })));
      close.setAttribute('aria-label', t('minimise'));
      close.setAttribute('aria-expanded', 'true');
      box = el('section', { className: `box ${side}` }, el('header', {}, logo(), el('h2', { textContent: t('title') }), close), el('p', { className: 'lead', textContent: lead }));
      if (s.currency) box.append(el('p', { className: 'market', textContent: t('market', area(H.REGION_AREA[s.region]), s.currency) }));
      if (s.points) {
        const row = (key, n) => [el('dt', { textContent: t(key) }), el('dd', { textContent: money(n, s.currency) })];
        box.append(...chart(s, s.today, lead), el('dl', {}, ...row('latestLabel', s.latest), ...row('lowestLabel', s.low), ...row('highestLabel', s.high)));
      }
      if (s.points || s.kind === 'older') {
        box.append(el('a', { href: H.productUrl(s.id, s.region), target: '_blank', rel: 'noopener', textContent: t('link') }));
      }
      if (s.kind === 'none') box.append(el('button', { className: 'action', type: 'button', textContent: t('record'), onclick: (e) => { e.currentTarget.disabled = true; load(s.pageId, true); } }));
      if (s.kind === 'failed') box.append(el('button', { className: 'action', type: 'button', textContent: t('retry'), onclick: (e) => { e.currentTarget.disabled = true; load(s.pageId, s.record); } }));
      if (s.points || s.kind === 'older') box.append(el('p', { className: 'note', textContent: `${t('priceNote')} ${t('commission')}` }));
    }
    box.lang = lang;
    box.dir = lang === 'he' ? 'rtl' : 'ltr';
    box.setAttribute('aria-label', t('title'));
    shadow.replaceChildren(box);
    if (!host.isConnected) document.documentElement.append(host);
    if (focus) shadow.querySelector('.open, .icon').focus();
  }

  async function check(id, region, record) {
    try {
      const res = await fetch(H.checkUrl(id, region, record), { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) });
      const data = await res.json();
      if (res.status === 404 && data.error === 'not_found') return { kind: 'missing' };
      if (!res.ok) return { kind: 'failed' };
      const summary = H.summarize(data, new Date().toISOString().slice(0, 10));
      if (!record || !['none', 'few'].includes(summary.kind)) return summary;
      return { kind: data.recording === true ? 'recording' : 'full', currency: summary.currency };
    } catch {
      return { kind: 'failed' };
    }
  }

  let page = null;

  async function load(id, record = false) {
    const { region, country } = H.market(document.cookie, location.hostname);
    if (!region) return render({ kind: 'uncovered', country });
    const s = await check(id, region, record);
    if (id !== page) return;
    if (s.points) open = true;
    render({ ...s, region, country, record, pageId: id, today: new Date().toISOString().slice(0, 10) }, host.isConnected);
  }

  function visit() {
    const id = H.itemId(location.pathname);
    if (id === page) return;
    page = id;
    open = false;
    host.remove();
    if (id) load(id);
  }

  visit();
  globalThis.navigation?.addEventListener('currententrychange', visit);
})();
