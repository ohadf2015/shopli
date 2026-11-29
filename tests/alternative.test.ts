import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alternativeQuery, keepTheProduct, isStoreUrl, mentionsBrand, resolveStoreLink, titleFromStoreUrl } from '../lib/alternative';

test('store URLs give the product name they carry', () => {
  const t = (u: string) => titleFromStoreUrl(isStoreUrl(u)!);
  assert.equal(t('https://www.amazon.com/Stanley-Quencher-FlowState-Stainless-Insulated/dp/B0CJZMP7L1?th=1'), 'Stanley Quencher FlowState Stainless Insulated');
  assert.equal(t('https://www.walmart.com/ip/Ninja-Air-Fryer-4-Quart-AF101/123456'), 'Ninja Air Fryer 4 Quart AF101');
  assert.equal(t('https://www.ebay.com/itm/Wireless-Earbuds-Bluetooth-5-3/1234567890'), 'Wireless Earbuds Bluetooth 5 3');
  assert.equal(t('https://www.temu.com/led-strip-lights-50ft-g-601099512345678.html'), 'led strip lights 50ft');
  assert.equal(t('https://www.amazon.com/dp/B0CJZMP7L1'), null);
  assert.equal(isStoreUrl('https://evil.com/Stanley-Cup/dp/1'), null);
  assert.equal(isStoreUrl('http://www.amazon.com/x'), null);
});

test('the brand is dropped from the search and named so replicas can be filtered', () => {
  const q = alternativeQuery('Stanley Quencher FlowState Stainless Insulated 40oz Tumbler', true)!;
  assert.deepEqual(q.brands.sort(), ['flowstate', 'quencher', 'stanley']);
  assert.equal(q.query, 'stainless insulated 40oz tumbler');
  assert.deepEqual(alternativeQuery('dyson airwrap', false), null, 'only trademark words left: ask for a description');
  assert.deepEqual(alternativeQuery('Wireless earbuds with noise cancelling', false)!.brands, []);
  assert.equal(alternativeQuery('Ninja Air Fryer 4 Quart AF101', true)!.query, 'air fryer 4 quart');
  assert.deepEqual(alternativeQuery('Owala FreeSip Insulated Water Bottle', false)!.brands.sort(), ['freesip', 'owala']);
  assert.ok(mentionsBrand('For Stanley 40oz cup lid', ['stanley']));
  assert.ok(!mentionsBrand('Stainless 40oz tumbler', ['stanley']));
});

test('store short links follow store hosts only', async () => {
  const hop = (map: Record<string, string>) =>
    (async (u: string) => new Response('', { status: 302, headers: { location: map[u] } })) as unknown as typeof fetch;
  const ok = await resolveStoreLink(new URL('https://a.co/d/abc'), hop({ 'https://a.co/d/abc': 'https://www.amazon.com/Owala-FreeSip-Insulated/dp/B0B' }));
  assert.equal(ok?.hostname, 'www.amazon.com');
  const bad = await resolveStoreLink(new URL('https://a.co/d/x'), hop({ 'https://a.co/d/x': 'http://169.254.169.254/' }));
  assert.equal(bad, null);
});

test('accessories, price outliers and repeats are not "the product"', () => {
  const kept = keepTheProduct(
    [
      { title: 'Stainless Steel 40oz Tumbler with Handle', price: 12 },
      { title: '40OZ Tumbler Replacement Flip Straw Lid', price: 1.8 },
      { title: '6.5cm Protective Silicone Boot Sleeve Compatible with 40oz Tumbler', price: 2.1 },
      { title: 'For 40oz cup 8PCS straw topper set', price: 1.5 },
      { title: 'Stainless Steel 40oz Tumbler with Handle', price: 12.5 },
      { title: 'Insulated 40oz Travel Mug', price: 3 },
      { title: 'Vacuum Insulated Tumbler 1200ml', price: 14 },
    ],
    '40oz insulated tumbler'
  ).map((p) => p.title);
  assert.deepEqual(kept, ['Stainless Steel 40oz Tumbler with Handle', 'Vacuum Insulated Tumbler 1200ml']);
  assert.equal(keepTheProduct([{ title: 'Phone case for iPhone', price: 3 }], 'phone case').length, 1);
});
