import { test } from 'node:test';
import assert from 'node:assert/strict';

import { pageType, trafficSource, trackConversion } from '../lib/analytics';
import { orderEvent, attributionOf, type ReportRow } from '../lib/affiliate-orders';
import { serverEventBodies, stableUuid } from '../lib/offsite-click';
import { boostsFor, ordersByProduct, withOrders, BOOST_MAX } from '../lib/discovery-learn';

test('every funnel page gets its own page type', () => {
  const cases: Array<[string, string]> = [
    ['/', 'home'], ['/il', 'home'], ['/us/', 'home'],
    ['/us/product/1005007001', 'product'], ['/il/search', 'search'],
    ['/us/blog/mini-projector-buying-guide-hy300', 'guide'], ['/how-to-temu-israel', 'guide'],
    ['/uk/compare/a-vs-b', 'compare'], ['/il/mood/cozy', 'mood'], ['/de/collection/kitchen', 'collection'],
    ['/il/wishlist', 'wishlist'], ['/us/trending', 'trending'], ['/il/weekly/2026-48', 'weekly'],
    ['/landed', 'landed_cost'], ['/us/popcorn-pens', 'popcorn'], ['/us/about', 'other'],
  ];
  for (const [path, type] of cases) assert.equal(pageType(path), type, path);
});

test('a visit is named by the assistant, engine or app it came from', () => {
  assert.equal(trafficSource({ utm_source: 'chatgpt.com' }), 'chatgpt');
  assert.equal(trafficSource({ landing_referrer_host: 'chatgpt.com' }), 'chatgpt');
  assert.equal(trafficSource({ landing_referrer_host: 'www.google.co.il' }), 'google');
  assert.equal(trafficSource({ landing_referrer_host: 'www.perplexity.ai' }), 'perplexity');
  assert.equal(trafficSource({ utm_source: 'tg' }), 'telegram');
  assert.equal(trafficSource({ utm_source: 'pinterest', utm_medium: 'social' }), 'social');
  assert.equal(trafficSource({ landing_referrer_host: 'some-blog.example' }), 'referral');
  assert.equal(trafficSource({}), 'direct');
});

test('a conversion carries its PostHog session and replay link, and flags automated browsers', () => {
  const sent: Record<string, unknown>[] = [];
  const win = {
    location: { pathname: '/us/product/1005007001', search: '?utm_source=chatgpt.com', hostname: 'www.tryshopli.com' },
    document: { title: 'Projector', referrer: '' },
    navigator: { webdriver: true },
    posthog: {
      capture: () => {},
      get_session_id: () => '01a24702-a8e8-7538-8fee-a93f23a0d518',
      get_session_replay_url: () => 'https://eu.posthog.com/project/151059/replay/01a24702-a8e8-7538-8fee-a93f23a0d518?t=12',
    },
    gr: { capture: (_e: string, p?: Record<string, unknown>) => { sent.push(p ?? {}); } },
  };
  trackConversion('product_viewed', { product_id: '1005007001' }, win);
  assert.equal(sent[0].ph_session_id, '01a24702-a8e8-7538-8fee-a93f23a0d518');
  assert.match(String(sent[0].replay_url), /\/replay\/01a24702/);
  assert.equal(sent[0].page_type, 'product');
  assert.equal(sent[0].traffic_source, 'chatgpt');
  assert.equal(sent[0].is_automation, true);
});

const order: ReportRow = {
  sub_order_id: '8200000000000001',
  status: 'Payment Completed',
  product_id: '1005007001',
  currency: 'USD',
  paid_cents: 2599,
  commission_paid_cents: 182,
  commission_finished_cents: null,
  ship_to_country: 'US',
  created_at: '2026-12-04T10:00:00.000Z',
  click_path: '/us/product/1005007001',
  click_placement: 'pdp_sticky',
  click_session_id: '01a24702-a8e8-7538-8fee-a93f23a0d518',
  click_distinct_id: '019fae47-af30-7ac6-bd7a-1cbe0bb76369',
};

test('an order joins the visitor and session that clicked, worth its commission', () => {
  const e = orderEvent(order);
  assert.equal(e.event, 'affiliate_order_placed');
  assert.equal(e.distinctId, order.click_distinct_id);
  assert.equal(e.props.$session_id, order.click_session_id);
  assert.equal(e.props.value, 1.82);
  assert.equal(e.props.order_value, 25.99);
  assert.equal(e.props.region, 'us');
  assert.equal(e.props.attribution, 'click');
  assert.equal(e.timestamp, order.created_at);
});

test('an order only matched by country is not tied to someone else\'s visit', () => {
  const e = orderEvent({ ...order, click_placement: 'same_country' });
  assert.equal(attributionOf({ click_path: '/us/x', click_placement: 'same_country' }), 'same_country');
  assert.equal(e.distinctId, `order-${order.sub_order_id}`);
  assert.equal('$session_id' in e.props, false);
  assert.equal(orderEvent({ ...order, click_path: null, click_placement: null }).props.attribution, 'none');
});

test('server events go to both sinks with ids that survive a retry', () => {
  const e = orderEvent(order);
  const a = serverEventBodies([e]);
  const b = serverEventBodies([e]);
  assert.equal(a.posthog.batch[0].uuid, b.posthog.batch[0].uuid);
  assert.match(stableUuid('x'), /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(a.growthRadar.batch[0].event, 'growth:affiliate_order_placed');
  assert.equal(a.growthRadar.batch[0].insert_id, `order-${order.sub_order_id}`);
  assert.equal(a.posthog.batch[0].properties.$process_person_profile, false);
  assert.equal('ship_to_country' in a.posthog.batch[0].properties, true);
});

test('what people bought lifts those products on the region they bought from', () => {
  const rows = [
    { product_id: 'p1', ship_to_country: 'IL', click_path: '/us/product/p1', age_days: 0 },
    { product_id: 'p1', ship_to_country: 'US', click_path: null, age_days: 7 },
    { product_id: 'p2', ship_to_country: 'IL', click_path: null, age_days: 1 },
  ];
  const us = ordersByProduct(rows, 'us');
  assert.equal(us.get('p1'), 1.5);
  assert.equal(us.has('p2'), false);
  const learned = withOrders(null, us, 'us', '2026-12-05');
  const boosts = boostsFor(learned, [{ productId: 'p1' }, { productId: 'p3' }]);
  assert.ok(Math.abs(boosts.get('p1')! - 1.15) < 1e-9);
  assert.equal(boosts.has('p3'), false, 'an unmeasured, unbought product ranks as before');
  const many = boostsFor(withOrders(null, new Map([['p1', 50]]), 'us', 'd'), [{ productId: 'p1' }]);
  assert.equal(many.get('p1'), BOOST_MAX);
  assert.equal(withOrders(null, new Map(), 'us', 'd'), null);
});

test('a Growth Radar event fired before gr.js loads is sent once it does', async () => {
  const sent: string[] = [];
  const win: any = { location: { pathname: '/us/product/1005007001', search: '', hostname: 'x' }, document: { title: '', referrer: '' } };
  (globalThis as any).window = win;
  try {
    trackConversion('product_viewed', { product_id: '1005007001' }, win);
    assert.deepEqual(sent, []);
    win.gr = { capture: (e: string) => { sent.push(e); } };
    await new Promise((r) => setTimeout(r, 400));
    assert.deepEqual(sent, ['growth:product_viewed']);
  } finally {
    delete (globalThis as any).window;
  }
});
