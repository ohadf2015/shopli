// Plain CommonJS so next.config.js (redirects) and the search page share it.

/**
 * Listings AliExpress has ended that ChatGPT answers still link to. Each one
 * redirects to a live search for the same kind of product, and the search page
 * says in one line that the listing ended.
 * @type {Record<string, { query: string, name: { en: string, he: string } }>}
 */
const ENDED_PRODUCTS = {
  '3256809322622768': {
    query: 'eyebrow growth serum',
    name: { en: 'eyebrow growth serum', he: 'סרום להצמחת גבות' },
  },
  '1005010044108059': {
    query: 'electronics cable organizer bag',
    name: { en: 'waterproof cable organizer bag', he: 'תיק ארגון כבלים עמיד למים' },
  },
  '1005011681039717': {
    query: 'softbox lighting kit',
    name: { en: 'Andoer softbox light kit', he: 'ערכת התאורה של Andoer עם סופטבוקס' },
  },
};

/** next.config.js redirects: not permanent, so a listing that returns can be dropped from the list. */
function endedProductRedirects() {
  return Object.entries(ENDED_PRODUCTS).map(([id, p]) => ({
    source: `/:region/product/${id}`,
    destination: `/:region/search?q=${encodeURIComponent(p.query)}&ended=${id}`,
    permanent: false,
  }));
}

/** The ended listing a search was redirected from, or null. */
function endedProduct(id) {
  return (typeof id === 'string' && Object.prototype.hasOwnProperty.call(ENDED_PRODUCTS, id) && ENDED_PRODUCTS[id]) || null;
}

module.exports = { ENDED_PRODUCTS, endedProductRedirects, endedProduct };
