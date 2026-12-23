import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CouponChip from '../components/CouponChip';
import { promoCaveat, promoTerms } from '../lib/promo-code';
import { getProductCopy } from '../lib/product-copy';
import { agentProduct } from '../lib/agent';
import { productMarkdown } from '../lib/product-markdown';
import { SHOPLI_MCP_TOOLS } from '../lib/shopli-mcp-tools';

const LANGS = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'];
const promo = { code: 'SELLER5', value: 'On order over ILS 305.6 , get ILS 81.50 off', minSpend: 305.6, endsAt: '2099-12-26 22:59:59' };
const product: any = { id: '1005007001230000', title: 'Lamp', price: 5, currency: 'ILS', rating: 97, volume: 1200, imageUrl: '', affiliateLink: '', promoCode: promo };

test('a code from the affiliate API is shown with its limits said, in every language', () => {
  assert.equal(new Set(LANGS.map(promoCaveat)).size, LANGS.length);
  for (const locale of LANGS) {
    const html = renderToStaticMarkup(createElement(CouponChip, { promo, productId: product.id, locale, placement: 'test' }));
    assert.ok(html.includes('SELLER5'), locale);
    assert.ok(html.includes(renderToStaticMarkup(createElement('i', null, promoCaveat(locale))).slice(3, -4)), locale);
    assert.match(promoTerms(promo, locale)!, /81[.,]50/, locale);
  }
});

test('assistants get the same caveat with the code', () => {
  const p = agentProduct(product, 'il');
  assert.equal(p.promoCode!.note, promoCaveat('en'));
  assert.ok(productMarkdown('il', p, []).includes(promoCaveat('en')));
});

test('a stored code that has ended is dropped, a live one is kept', async () => {
  const read = (endsAt: string) => getProductCopy(product.id, 'il', async () => [{ body: { ...product, promoCode: { ...promo, endsAt } } }]);
  assert.equal((await read('2026-01-01 00:00:00'))!.promoCode ?? null, null);
  assert.equal((await read(promo.endsAt))!.promoCode!.code, 'SELLER5');
});

test('codes copied from the portal are gone, with the checkout script and the tool that listed them', () => {
  for (const f of ['lib/coupon-checks.json', 'lib/coupons.ts', 'scripts/coupon-check', 'pages/[region]/coupons.tsx']) assert.ok(!existsSync(f), f);
  assert.ok(!SHOPLI_MCP_TOOLS.some((t) => /coupon/i.test(t.name)));
});
