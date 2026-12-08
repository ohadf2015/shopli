import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productJsonLd, faqJsonLd, SITE_URL } from '../lib/seo';

const base = {
  title: 'Widget',
  url: `${SITE_URL}/eu/product/123`,
  price: 9.9,
  currency: 'EUR',
  region: 'eu',
};

test('PDP rule: productJsonLd emits no aggregateRating without rating args', () => {
  const ld = productJsonLd(base) as Record<string, unknown>;
  assert.equal(ld.aggregateRating, undefined);
  assert.ok(JSON.stringify(ld).includes('"@type":"Offer"'));
});

test('no Product schema carries a rating: ratings come from AliExpress buyers, not Shopli', async () => {
  // Google's review snippet rules forbid marking up ratings gathered from
  // another site. Shopli has no ratings of its own, so none may appear.
  const { productGroupJsonLd } = await import('../lib/seo');
  const sneaky = { ...base, ratingValue: 4.7, reviewCount: 2341 } as any;
  assert.ok(!JSON.stringify(productJsonLd(sneaky)).includes('Rating'));
  const group = productGroupJsonLd({ name: 'x', description: 'y', url: base.url, products: [sneaky] });
  assert.ok(!JSON.stringify(group).includes('Rating'));
  assert.deepEqual(group.variesBy, ['https://schema.org/price']);
});

test('pages build Product schema without passing ratings in', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const f = join(d, n);
      return statSync(f).isDirectory() ? walk(f) : f.endsWith('.tsx') ? [f] : [];
    });
  const offenders = walk(join(process.cwd(), 'pages')).filter((f) =>
    /ratingValue\s*:|aggregateRating\s*:/.test(readFileSync(f, 'utf8'))
  );
  assert.deepEqual(offenders, []);
});

test('canonical site url is www.tryshopli.com', () => {
  assert.equal(SITE_URL, 'https://www.tryshopli.com');
});

test('faqJsonLd emits one Question per real Q&A pair', () => {
  const ld = faqJsonLd([
    { question: 'Is shipping free?', answer: 'On most picks, yes.' },
    { question: 'How long does it take?', answer: '10-20 days to the EU.' },
  ]) as any;
  assert.equal(ld['@type'], 'FAQPage');
  assert.equal(ld.mainEntity.length, 2);
  assert.equal(ld.mainEntity[0]['@type'], 'Question');
  assert.equal(ld.mainEntity[0].acceptedAnswer.text, 'On most picks, yes.');
});

test('faqJsonLd returns null rather than an invalid empty FAQPage', () => {
  // A post with no FAQ, or one whose translations are missing for this locale,
  // must not emit an FAQPage with an empty mainEntity — that is invalid markup.
  assert.equal(faqJsonLd([]), null);
  assert.equal(faqJsonLd([{ question: '', answer: '' }]), null);
  assert.equal(faqJsonLd([{ question: 'Q?', answer: '   ' }]), null);
  // Partial data: keep the complete pairs, drop the incomplete one.
  const ld = faqJsonLd([{ question: 'Q?', answer: 'A.' }, { question: 'Q2?', answer: '' }]) as any;
  assert.equal(ld.mainEntity.length, 1);
});

test('listingProductsJsonLd lists each card as a Product linked to its on-site page, without ratings', async () => {
  const { listingProductsJsonLd } = await import('../lib/seo');
  const out = listingProductsJsonLd('Today', 'https://www.tryshopli.com/eu', 'eu', 'EUR', [
    { id: '1005007791905416', title: 'Earphone clip', imageUrl: 'https://ae-pic-a1.aliexpress-media.com/kf/a.png', price: 2.12 },
    { id: '1005009384662260', title: 'Cable clips', imageUrl: '', price: 3.19 },
  ]) as any[];
  assert.equal(out[0]['@type'], 'ItemList');
  assert.equal(out[0].itemListElement[0].url, 'https://www.tryshopli.com/eu/product/1005007791905416');
  const products = out.filter((x) => x['@type'] === 'Product');
  assert.equal(products.length, 2);
  assert.equal(products[0].offers.price, '2.12');
  assert.equal(products[0].offers.priceCurrency, 'EUR');
  // The offer is the affiliate buy link; the product's own url stays its on-site page.
  assert.equal(products[0].offers.url, 'https://www.tryshopli.com/api/go?id=1005007791905416&src=jsonld&pid=1005007791905416&region=eu');
  assert.equal(products[0].url, 'https://www.tryshopli.com/eu/product/1005007791905416');
  assert.equal(products[0].sku, '1005007791905416');
  assert.ok(products.every((p) => !p.aggregateRating));
  assert.deepEqual(listingProductsJsonLd('x', 'u', 'eu', 'EUR', []), []);
});
