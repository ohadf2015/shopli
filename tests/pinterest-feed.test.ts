import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPinterestFeed, pinDescription, pinterestRegion, PINTEREST_REGIONS } from '../lib/pinterest-feed';
import { mailCopy } from '../lib/mail-copy';
import { getServerSideProps } from '../pages/pinterest/[feed]';
import type { Pick } from '../lib/picks';

const pick = (over: Partial<Pick> = {}): Pick => ({
  productId: '1005007001234567', title: 'Lamp & "Shade" <USB>\u0001', price: 4.69, currency: '', category: 'Home', reason: 'price_drop', score: 1,
  imageUrl: 'https://ae-pic-a1.aliexpress-media.com/kf/a.png_640x640.jpg', rating: 97, volume: 900,
  perDay: 12.4, recentPerDay: 60, surge: 5, spanDays: 14, priceNow: 4.69, priceMedian: 6.5, dropPct: 28, asOf: '2026-12-08', ...over,
});

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

/** Fails on an unescaped & or < and on tags that do not nest. */
function assertWellFormed(xml: string) {
  const open: string[] = [];
  const rest = xml.replace(/^<\?xml[^>]*\?>/, '').replace(/<(\/?)([\w:]+)((?:\s+[\w:]+="[^"<]*")*)\s*(\/?)>/g, (_, close, name, _attrs, self) => {
    if (close) assert.equal(open.pop(), name);
    else if (!self) open.push(name);
    return '';
  });
  assert.deepEqual(open, []);
  assert.doesNotMatch(rest, /[<>]/);
  assert.doesNotMatch(xml, /&(?!(?:amp|lt|gt|quot|apos);)/);
  assert.doesNotMatch(xml, /[\u0000-\u0008]/);
}

test('every feed is well formed, and every item has its image, tagged link and disclosure', () => {
  for (const region of PINTEREST_REGIONS) {
    const xml = buildPinterestFeed(region, [pick(), pick({ productId: '1005007001234568', reason: 'surging' }), pick({ productId: '3', imageUrl: '' })]);
    assertWellFormed(xml);
    const items = xml.split('<item>').slice(1);
    assert.equal(items.length, 2);
    for (const item of items) {
      assert.match(item, /<enclosure url="https:\/\/ae-pic-a1\.aliexpress-media\.com\/kf\/a\.png" type="image\/png" length="0"\/>/);
      assert.match(item, /<media:content url="[^"]+a\.png"/);
      assert.match(item, new RegExp(`<link>https://www\\.tryshopli\\.com/${region}/product/\\d+\\?utm_source=pinterest&amp;utm_medium=social</link>`));
      assert.ok(item.includes(mailCopy(region).disclosure.replace(/'/g, '&apos;')), region);
      assert.match(item, new RegExp(`<guid isPermaLink="false">${region}-\\d+</guid>`));
      assert.match(item, /<pubDate>Tue, 08 Dec 2026 00:00:00 GMT<\/pubDate>/);
    }
  }
});

test('a pin says what was measured and on which day, in the board’s language', () => {
  const said = (region: (typeof PINTEREST_REGIONS)[number], over: Partial<Pick> = {}) => plain(pinDescription(region, pick(over)));
  assert.match(said('us'), /^It cost \$4\.69 on December 8, 2026, 28% below its usual price over the last 14 days\. Shopli earns/);
  assert.match(said('es'), /^Costaba 4,69 € el 8 de diciembre de 2026, un 28 % menos que su precio habitual de los últimos 14 días\./);
  assert.match(said('it'), /^Costava 4,69 € l’8 dicembre 2026, il 28% in meno/);
  assert.match(said('it', { asOf: '2026-12-01' }), /^Costava 4,69 € il 1º dicembre 2026,/);
  assert.match(said('fr', { asOf: '2026-12-01' }), /^Son prix était de 4,69 € le 1er décembre 2026, soit 28 % de moins/);
  assert.match(said('de', { reason: 'surging' }), /am 8\. Dezember 2026 bei 4,69 €\. Davon werden etwa 60 am Tag verkauft, an einem normalen Tag sind es 12\./);
  assert.match(said('us', { reason: 'bestseller' }), /About 12 are sold a day\. Shopli earns/);
});

test('no picks give a valid empty feed that is cached briefly and kept out of search', async () => {
  const headers: Record<string, string> = {};
  let body = '';
  const res = { setHeader: (k: string, v: string) => { headers[k] = v; }, write: (s: string) => { body += s; }, end() {} };
  const saved = { ...process.env };
  delete process.env.DATABASE_URL;
  delete process.env.NEON_DATABASE_URL;
  try {
    await getServerSideProps({ params: { feed: 'us.xml' }, res } as any);
  } finally {
    process.env = saved;
  }
  assertWellFormed(body);
  assert.match(body, /<rss version="2\.0"/);
  assert.doesNotMatch(body, /<item>/);
  assert.equal(headers['Cache-Control'], 'public, s-maxage=30, must-revalidate');
  assert.equal(headers['X-Robots-Tag'], 'noindex');
  assert.match(headers['Content-Type'], /^application\/rss\+xml/);
});

test('only the five boards have a feed', async () => {
  assert.equal(pinterestRegion('de.xml'), 'de');
  for (const file of ['il.xml', 'us', 'usxml', undefined]) assert.equal(pinterestRegion(file), null);
  assert.deepEqual(await getServerSideProps({ params: { feed: 'il.xml' }, res: {} } as any), { notFound: true });
});
