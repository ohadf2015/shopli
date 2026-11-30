import { SITE_URL } from './seo';
import type { McpResource } from './mcp';

/**
 * MCP Apps view (the official "UI over MCP" extension, protocol 2026-01-26):
 * a host that supports it renders this HTML in a sandboxed iframe next to the
 * result of a tool that names it in `_meta.ui.resourceUri`. It shows the
 * products a search returned as cards with a link to each price history.
 * Hosts without MCP Apps ignore it and read the JSON result as before.
 */
export const PRODUCT_CARDS_URI = 'ui://shopli/product-cards.html';

const IMAGE_ORIGINS = ['https://ae-pic-a1.aliexpress-media.com', 'https://*.aliexpress-media.com', 'https://*.alicdn.com'];

const HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shopli products</title>
<style>
  :root { color-scheme: light dark; --fg: #141414; --muted: #5f5a54; --card: #fff; --line: #e4ded6; --accent: #c2410c; }
  [data-theme="dark"] { --fg: #f4f1ec; --muted: #b4ada5; --card: #1d1b19; --line: #3a3632; --accent: #fb923c; }
  body { margin: 0; padding: 8px; font: 14px/1.4 system-ui, sans-serif; color: var(--fg); background: transparent; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; }
  .card img { width: 100%; aspect-ratio: 1; object-fit: cover; background: var(--line); }
  .body { padding: 8px 10px 10px; display: flex; flex-direction: column; gap: 4px; flex: 1; }
  .title { font-weight: 600; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .price { font-weight: 700; font-size: 16px; }
  .meta, .note { color: var(--muted); font-size: 12px; }
  .verdict { font-size: 12px; font-weight: 600; color: var(--accent); }
  button { margin-top: auto; border: 1px solid var(--fg); background: transparent; color: var(--fg); border-radius: 6px; padding: 6px 8px; font: inherit; font-size: 13px; cursor: pointer; }
</style>
</head>
<body>
<div id="root" class="note">Waiting for results.</div>
<script>
(function () {
  var SITE = ${JSON.stringify(SITE_URL)};
  var root = document.getElementById('root');
  var nextId = 1;
  var pending = {};

  function send(msg) { window.parent.postMessage(msg, '*'); }
  function request(method, params) {
    var id = nextId++;
    send({ jsonrpc: '2.0', id: id, method: method, params: params });
    return new Promise(function (resolve) { pending[id] = resolve; });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  function resize() {
    send({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { height: document.documentElement.scrollHeight } });
  }
  function applyTheme(ctx) {
    var dark = ctx && ctx.theme ? ctx.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }
  function openLink(url) {
    if (typeof url !== 'string' || url.indexOf(SITE + '/') !== 0) return;
    request('ui/open-link', { url: url }).then(function (res) {
      if (!res || res.error) window.open(url, '_blank', 'noopener');
    });
  }
  function render(result) {
    var data = result && result.structuredContent;
    if (!data && result && result.content && result.content[0] && result.content[0].type === 'text') {
      try { data = JSON.parse(result.content[0].text); } catch (e) { data = null; }
    }
    root.className = '';
    root.textContent = '';
    if (!data || data.ok === false || !data.products || !data.products.length) {
      root.className = 'note';
      root.textContent = (data && data.message) || 'No products to show.';
      resize();
      return;
    }
    var grid = el('div', 'grid');
    data.products.forEach(function (p) {
      var card = el('div', 'card');
      if (typeof p.imageUrl === 'string' && p.imageUrl.indexOf('https://') === 0) {
        var img = el('img');
        img.src = p.imageUrl;
        img.alt = '';
        img.loading = 'lazy';
        card.appendChild(img);
      }
      var body = el('div', 'body');
      body.appendChild(el('div', 'title', p.title));
      body.appendChild(el('div', 'price', Number(p.price).toFixed(2) + ' ' + p.currency));
      var meta = [];
      if (p.rating) meta.push(p.rating + ' stars');
      if (p.totalOrders) meta.push(p.totalOrders + ' orders');
      if (meta.length) body.appendChild(el('div', 'meta', meta.join(', ')));
      if (p.verdict && p.verdict.label) body.appendChild(el('div', 'verdict', p.verdict.label));
      var btn = el('button', null, 'Price history');
      btn.type = 'button';
      btn.addEventListener('click', function () { openLink(p.url); });
      body.appendChild(btn);
      card.appendChild(body);
      grid.appendChild(card);
    });
    root.appendChild(grid);
    root.appendChild(el('p', 'note', 'Prices from AliExpress for this region. Shopli earns a commission on purchases through its links.'));
    resize();
  }

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    var m = event.data;
    if (!m || m.jsonrpc !== '2.0') return;
    if (m.id != null && !m.method && pending[m.id]) {
      pending[m.id](m);
      delete pending[m.id];
      return;
    }
    if (m.method === 'ui/notifications/tool-result') render(m.params);
    else if (m.method === 'ui/notifications/host-context-changed') applyTheme(m.params);
    else if (m.method && m.id != null) send({ jsonrpc: '2.0', id: m.id, result: {} });
  });

  applyTheme(null);
  request('ui/initialize', {
    protocolVersion: '2026-01-26',
    appInfo: { name: 'shopli-product-cards', version: '1.0.0' },
    appCapabilities: {}
  }).then(function (res) {
    applyTheme(res && res.result && res.result.hostContext);
    send({ jsonrpc: '2.0', method: 'ui/notifications/initialized', params: {} });
  });
})();
</script>
</body>
</html>
`;

export const PRODUCT_CARDS_VIEW: McpResource = {
  uri: PRODUCT_CARDS_URI,
  name: 'product-cards',
  title: 'Shopli product cards',
  description: 'Shows AliExpress products from a search as cards with price, rating and orders, each linking to its Shopli price history.',
  mimeType: 'text/html;profile=mcp-app',
  text: HTML,
  _meta: { ui: { csp: { resourceDomains: IMAGE_ORIGINS }, prefersBorder: false } },
};
