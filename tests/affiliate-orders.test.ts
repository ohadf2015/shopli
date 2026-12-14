import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aeTimeToIso,
  attributeClick,
  attributeOrders,
  expectedCommissionCents,
  fetchOrders,
  lookedUp,
  mapOrder,
  mergeOrders,
  parseOrderPage,
  productHref,
  rateToBp,
  summarizeEarnings,
  toAeTime,
  type EarningsRow,
  regionForOrder,
  watchBoughtProducts,
} from '../lib/affiliate-orders';

const ROW = {
  product_detail_url: 'https://www.aliexpress.com/item/1005010155060255.html',
  estimated_paid_commission: 449,
  product_count: 1,
  order_number: 1124336119514687,
  parent_order_number: 1124336119504687,
  order_status: 'Payment Completed',
  settled_currency: 'USD',
  category_id: 15,
  product_id: 1005010155060255,
  order_type: 'global',
  tracking_id: 'shopli',
  created_time: '2026-11-28 04:45:57',
  paid_time: '2026-11-28 04:47:16',
  custom_parameters: '{}',
  is_new_buyer: 'Y',
  ship_to_country: 'IL',
  sub_order_id: 1124336119514687,
  product_title: 'TIMEMORE Chestnut C5 ESP PRO',
  paid_amount: 6420,
  commission_rate: '7.00%',
  order_platform: 'affiliate_platform',
  order_id: 1124336119504687,
};

test('mapOrder keeps ids as strings and amounts as integer cents', () => {
  const o = mapOrder(ROW)!;
  assert.equal(o.subOrderId, '1124336119514687');
  assert.equal(o.orderId, '1124336119504687');
  assert.equal(o.productId, '1005010155060255');
  assert.equal(o.paidCents, 6420);
  assert.equal(o.commissionPaidCents, 449);
  assert.equal(o.commissionFinishedCents, null);
  assert.equal(o.commissionRateBp, 700);
  assert.equal(o.currency, 'USD');
  assert.equal(o.isNewBuyer, true);
  assert.equal(o.createdAt, '2026-11-28T12:45:57.000Z');
  assert.equal(o.raw, ROW);
});

test('7% of the paid amount matches the reported commission in cents', () => {
  const o = mapOrder(ROW)!;
  assert.equal(Math.floor((o.paidCents * o.commissionRateBp!) / 10000), o.commissionPaidCents);
  assert.equal(rateToBp('0.0%'), 0);
  assert.equal(rateToBp('nope'), null);
});

test('mapOrder rejects a row without an id or a parseable time', () => {
  assert.equal(mapOrder({ ...ROW, sub_order_id: undefined, order_number: undefined }), null);
  assert.equal(mapOrder({ ...ROW, created_time: '28/11/2026' }), null);
  assert.throws(() => mapOrder({ ...ROW, sub_order_id: 9907199254740993 }));
});

test('Pacific times convert across daylight saving', () => {
  assert.equal(aeTimeToIso('2026-07-01 10:00:00'), '2026-07-01T17:00:00.000Z');
  assert.equal(aeTimeToIso('2026-01-01 10:00:00'), '2026-01-01T18:00:00.000Z');
  assert.equal(toAeTime(new Date('2026-11-29T12:42:00Z')), '2026-11-29 04:42:00');
});

test('mergeOrders keeps the later lifecycle status for one sub-order', () => {
  const paid = mapOrder(ROW)!;
  const settled = mapOrder({ ...ROW, order_status: 'Completed Settlement', estimated_finished_commission: 400 })!;
  const invalid = mapOrder({ ...ROW, order_status: 'Invalid' })!;
  assert.equal(mergeOrders([settled, paid])[0].status, 'Completed Settlement');
  assert.equal(mergeOrders([paid, settled, invalid])[0].status, 'Invalid');
  assert.equal(mergeOrders([paid, mapOrder({ ...ROW, sub_order_id: 1 })!]).length, 2);
});

test('expected commission: finished estimate once known, zero when invalid', () => {
  assert.equal(expectedCommissionCents({ status: 'Payment Completed', commissionPaidCents: 449, commissionFinishedCents: null }), 449);
  assert.equal(expectedCommissionCents({ status: 'Completed Settlement', commissionPaidCents: 449, commissionFinishedCents: 400 }), 400);
  assert.equal(expectedCommissionCents({ status: 'Invalid', commissionPaidCents: 449, commissionFinishedCents: 400 }), 0);
});

test('parseOrderPage: 405 is zero rows, other errors are failures', () => {
  const wrap = (r: any) => ({ aliexpress_affiliate_order_list_response: { resp_result: r } });
  assert.deepEqual(parseOrderPage(wrap({ resp_code: 405, resp_msg: 'The result is empty' })), { ok: true, rows: [], totalPages: 0 });
  assert.equal(parseOrderPage(wrap({ resp_code: 400, resp_msg: 'The time span beyond 180 days' })).ok, false);
  assert.equal(parseOrderPage({}).ok, false);
  assert.equal(parseOrderPage({ error_response: { code: 'ApiCallLimit', msg: 'ban' } }).ok, false);
  const page = parseOrderPage(wrap({ resp_code: 200, result: { total_page_no: 2, orders: { order: [ROW] } } }));
  assert.equal('rows' in page && page.rows.length, 1);
});

test('fetchOrders pages through every status and reports a failed call', async () => {
  const calls: Record<string, string>[] = [];
  const result = await fetchOrders(new Date('2026-11-29T12:00:00Z'), async (_m, p) => {
    calls.push(p);
    if (p.status === 'Invalid') return {};
    if (p.status !== 'Payment Completed') return { aliexpress_affiliate_order_list_response: { resp_result: { resp_code: 405 } } };
    const n = Number(p.page_no);
    return { aliexpress_affiliate_order_list_response: { resp_result: { resp_code: 200, result: { total_page_no: 2, orders: { order: [{ ...ROW, sub_order_id: n }] } } } } };
  });
  assert.equal(result.orders.length, 2);
  assert.deepEqual(result.errors, ['Invalid p1: no response']);
  assert.equal(calls[0].start_time, '2026-06-07 05:00:00');
  assert.equal(calls[0].time_type, 'Create Time');
});

test('attributeClick picks the last click on the product within the lookback', () => {
  const o = { productId: '1', createdAt: '2026-11-28T12:00:00Z' };
  const clicks = [
    { productId: '1', at: '2026-11-28T11:00:00Z', path: '/il/product/1', placement: 'pdp_sticky' },
    { productId: '1', at: '2026-11-27T11:00:00Z', path: '/il/collections/x', placement: null },
    { productId: '1', at: '2026-11-28T13:00:00Z', path: '/after', placement: null },
    { productId: '2', at: '2026-11-28T11:30:00Z', path: '/other', placement: null },
    { productId: '1', at: '2026-11-10T11:00:00Z', path: '/old', placement: null },
  ];
  assert.equal(attributeClick(o, clicks)!.path, '/il/product/1');
  assert.equal(attributeClick(o, clicks.slice(2)), null);
});

const row = (over: Partial<EarningsRow>): EarningsRow => ({
  sub_order_id: '1', status: 'Payment Completed', product_id: '10', product_title: 'A', currency: 'USD',
  paid_cents: 1000, commission_paid_cents: 70, commission_finished_cents: null, ship_to_country: 'IL',
  tracking_id: 'shopli', created_at: '2026-11-20T00:00:00Z', click_path: null, click_placement: null, click_checked: true, ...over,
});

test('summarizeEarnings totals valid orders and windows by order date', () => {
  const now = new Date('2026-11-29T00:00:00Z');
  const rows = [
    row({}),
    row({ sub_order_id: '2', status: 'Completed Settlement', commission_finished_cents: 60, ship_to_country: 'ES', click_path: '/es/product/11', product_id: '11' }),
    row({ sub_order_id: '3', status: 'Invalid' }),
    row({ sub_order_id: '4', created_at: '2026-09-01T00:00:00Z' }),
  ];
  const [s30] = summarizeEarnings(rows, 30, now);
  assert.deepEqual(s30.total, { orders: 2, gmvCents: 2000, commissionCents: 130 });
  assert.equal(s30.invalid, 1);
  assert.equal(s30.byStatus.Invalid.orders, 1);
  assert.equal(s30.byCountry.ES.commissionCents, 60);
  assert.equal(s30.byPage['/es/product/11'].orders, 1);
  assert.equal(s30.topProducts[0].productId, '10');
  const [s90] = summarizeEarnings(rows, 90, now);
  assert.equal(s90.total.orders, 3);
});

test('productHref prefers the clicked region, then the ship-to country', () => {
  assert.equal(productHref({ product_id: '5', ship_to_country: 'IL', click_path: '/es/product/5' }), '/es/product/5');
  assert.equal(productHref({ product_id: '5', ship_to_country: 'GB', click_path: null }), '/uk/product/5');
  assert.equal(productHref({ product_id: '5', ship_to_country: 'UK', click_path: null }), '/uk/product/5');
  assert.equal(productHref({ product_id: '5', ship_to_country: 'LT', click_path: null }), '/eu/product/5');
});

test('attributeOrders gives a cart sibling the click of its checkout, marked as inherited', () => {
  const a = mapOrder({ ...ROW, sub_order_id: 1, order_id: 3076460215486258, product_id: 100, ship_to_country: 'NL' })!;
  const b = mapOrder({ ...ROW, sub_order_id: 2, order_id: 3076460215436258, product_id: 200, ship_to_country: 'NL' })!;
  const otherBuyer = mapOrder({ ...ROW, sub_order_id: 4, order_id: 3076460215431111, product_id: 400, ship_to_country: 'NL' })!;
  const other = mapOrder({ ...ROW, sub_order_id: 3, product_id: 300, ship_to_country: 'NL', created_time: '2026-11-28 05:00:00' })!;
  const clicks = [{ productId: '100', at: '2026-11-28T12:40:00Z', path: '/eu/product/100', placement: 'pdp_main' }];
  const got = attributeOrders([a, b, other, otherBuyer], clicks);
  assert.equal(got.get('1')!.placement, 'pdp_main');
  assert.deepEqual(got.get('2'), { ...clicks[0], placement: 'same_checkout' });
  assert.equal(got.has('3'), false);
  assert.equal(got.has('4'), false);
});

test('fetchOrders keeps going past a row whose id lost precision', async () => {
  const result = await fetchOrders(new Date('2026-11-29T12:00:00Z'), async (_m, p) =>
    p.status === 'Payment Completed'
      ? { aliexpress_affiliate_order_list_response: { resp_result: { resp_code: 200, result: { total_page_no: 1, orders: { order: [{ ...ROW, sub_order_id: 9907199254740993 }, ROW] } } } } }
      : { aliexpress_affiliate_order_list_response: { resp_result: { resp_code: 405 } } });
  assert.equal(result.orders.length, 1);
  assert.equal(result.errors.length, 1);
});

test('fetchOrders reports pages it could not read', async () => {
  const many = await fetchOrders(new Date('2026-11-29T12:00:00Z'), async (_m, p) =>
    ({ aliexpress_affiliate_order_list_response: { resp_result: { resp_code: 200, result: { total_page_no: 99, orders: { order: [{ ...ROW, sub_order_id: Number(p.page_no) }] } } } } }));
  assert.ok(many.errors.some((e) => e.includes('99 pages, only 40 read')));
  const late = await fetchOrders(new Date(), async () => ({}), 175, Date.now() - 1);
  assert.equal(late.errors.length, 4);
  assert.ok(late.errors.every((e) => e.includes('deadline')));
});

test('an order on another product takes the latest same-country click within 48 hours, labelled as likely', () => {
  const o = mapOrder({ ...ROW, sub_order_id: 9, product_id: 900, ship_to_country: 'LT' })!;
  const click = (over: object) => ({ productId: '1', at: '2026-11-28T09:00:00Z', path: '/eu/product/1', placement: 'pdp_main', country: 'LT', ...over });
  assert.deepEqual(attributeOrders([o], [click({})]).get('9'), { ...click({}), placement: 'same_country' });
  assert.equal(attributeOrders([o], [click({ placement: 'selftest' }), click({ country: 'IL' }), click({ country: '' }), click({ at: '2026-11-26T09:00:00Z' }), click({ at: '2026-11-29T09:00:00Z' })]).size, 0);
});

test('an order older than the click log reads as not looked up, never as no click', () => {
  const o = mapOrder(ROW)!;
  assert.equal(lookedUp([o], null).size, 0);
  assert.equal(lookedUp([o], '2026-11-25T00:00:00Z').size, 0);
  assert.equal(lookedUp([o], '2026-11-01T00:00:00Z').size, 1);
  const [s] = summarizeEarnings(
    [row({ click_checked: false }), row({ sub_order_id: '2' }), row({ sub_order_id: '3', click_path: '/eu/product/1', click_placement: 'same_country' })],
    30,
    new Date('2026-11-29T00:00:00Z'),
  );
  assert.deepEqual(Object.keys(s.byPage).sort(), [
    '/eu/product/1 (likely: same country, another product)',
    'click not looked up (before the click log)',
    'no Shopli click found',
  ]);
});

test('a bought product is watched in the region its buyer reads', () => {
  assert.equal(regionForOrder({ click_path: '/fr/product/1', ship_to_country: 'HU' }), 'fr');
  assert.equal(regionForOrder({ click_path: null, ship_to_country: 'UK' }), 'uk');
  assert.equal(regionForOrder({ click_path: null, ship_to_country: 'NL' }), 'eu');
  assert.equal(regionForOrder({ click_path: null, ship_to_country: 'AU' }), 'us');
  assert.equal(regionForOrder({ click_path: null, ship_to_country: 'IL' }), 'il');
});

test('bought products go into the watch list once per product and region', async () => {
  const calls: any[] = [];
  const sql: any = (strings: TemplateStringsArray, ...values: any[]) => {
    calls.push({ text: strings.join('?'), values });
    if (strings[0].includes('SELECT DISTINCT')) {
      return Promise.resolve([
        { product_id: 'a', click_path: '/fr/product/a', ship_to_country: 'FR' },
        { product_id: 'a', click_path: null, ship_to_country: 'FR' },
        { product_id: 'b', click_path: null, ship_to_country: 'UK' },
      ]);
    }
    return Promise.resolve([{ product_id: 'a' }, { product_id: 'b' }]);
  };
  assert.equal(await watchBoughtProducts(sql), 2);
  const insert = calls.find((c) => c.text.includes('INSERT INTO watched_products'));
  assert.deepEqual(insert.values, [['a', 'b'], ['fr', 'uk']]);
});

test('earnings split orders by how they tie to a Shopli visit', () => {
  const base = { status: 'Payment Completed', currency: 'USD', paid_cents: 1000, commission_paid_cents: 70, commission_finished_cents: null, ship_to_country: 'FR', tracking_id: 'fish', product_title: 't', click_checked: true, created_at: '2026-12-08T00:00:00Z' };
  const rows = [
    { ...base, sub_order_id: '1', product_id: 'a', click_path: '/fr/product/a', click_placement: 'pdp_sticky' },
    { ...base, sub_order_id: '2', product_id: 'b', click_path: '/fr/product/a', click_placement: 'same_country' },
    { ...base, sub_order_id: '3', product_id: 'c', click_path: null, click_placement: null },
  ] as any[];
  const [s] = summarizeEarnings(rows, 30, new Date('2026-12-09T00:00:00Z'));
  assert.equal(s.byAttribution['bought the product they clicked'].orders, 1);
  assert.equal(s.byAttribution['likely: same-country click, another product'].orders, 1);
  assert.equal(s.byAttribution['no Shopli click found'].orders, 1);
});
