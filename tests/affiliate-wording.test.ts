import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildCouponPost, buildPickPost } from '../lib/telegram';
import { MAIL_COPY, mailCopy } from '../lib/mail-copy';
import { buildDigestEmail } from '../lib/price-watch';
import { buildPicksEmail } from '../lib/picks-mail';
import { REGIONS } from '../lib/regions';
import { getDemoProducts } from '../lib/demo-products';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const SOURCES = [...walk('pages'), ...walk('components'), ...walk('lib')].filter((f) => /\.tsx?$/.test(f)).map((f) => [f, readFileSync(f, 'utf8')] as const);

test('nothing says Shopli is a partner of AliExpress', () => {
  const claim = /AliExpress-Partner(?!programm)|партн[её]р AliExpress|AliExpress partner|partenaire (d'|officiel )?AliExpress|socio (de|oficial) (de )?AliExpress|שותפה (אפיליאט )?של אליאקספרס/i;
  for (const [f, src] of SOURCES) assert.doesNotMatch(src, claim, f);
});

test('no region promises free shipping, which AliExpress never tells us', () => {
  for (const r of Object.values(REGIONS)) assert.doesNotMatch(`${r.meta.title} ${r.meta.description}`, /free.shipping|משלוח חינם/i, r.code);
  assert.ok(getDemoProducts('eu', 'EUR').every((p) => !p.freeShipping));
});

test('every email and Telegram post with products carries the affiliate disclosure', () => {
  assert.equal(new Set(Object.values(MAIL_COPY).map((c) => c.disclosure)).size, Object.keys(MAIL_COPY).length);
  const dropped = [{ productId: '1', title: 'Lamp', baselinePrice: 10, lastPrice: 5, currency: 'EUR', url: 'https://www.tryshopli.com/eu/product/1' }];
  const plan: any = { tier: 'popular', seeds: [], items: [{ productId: '1', title: 'Lamp', price: 5, currency: 'EUR', imageUrl: '' }] };
  for (const region of Object.keys(REGIONS)) {
    for (const mail of [buildDigestEmail(region, dropped), buildPicksEmail(region, plan)]) {
      assert.ok(mail.html.includes(mailCopy(region).disclosure), `${region} html`);
      assert.ok(mail.text.includes(mailCopy(region).disclosure), `${region} text`);
    }
  }
  const pick: any = { productId: '1005007001234567', title: 'Lamp', category: 'Home', price: 5, currency: 'USD', reason: 'bestseller', perDay: 3, recentPerDay: 3, imageUrl: '' };
  assert.match(buildPickPost('us', pick).caption, /Shopli earns a commission/);
  assert.match(buildPickPost('il', pick).caption, /שופלי מרוויחה עמלה/);
  assert.match(buildCouponPost(JSON.parse(readFileSync('lib/coupon-checks.json', 'utf8'))[0]).caption, /שופלי מרוויחה עמלה/);
});

test('AliExpress is reached only by a click: buy links are marked and nothing opens or prefetches them', () => {
  let links = 0;
  for (const [f, src] of SOURCES.filter(([name]) => name.endsWith('.tsx'))) {
    assert.doesNotMatch(src, /http-equiv="refresh"|httpEquiv="refresh"/i, f);
    assert.doesNotMatch(src, /rel="prefetch"[^>]*api\/go|<Link[^>]*href=\{(outHref|railBuyHref|trendBuyHref|basketHref|goByIdPath)\(/, f);
    for (const [tag] of src.matchAll(/<a\s[^>]*?href=\{[^}]*(?:outHref|railBuyHref|trendBuyHref|basketHref|goByIdPath|buyLink|buyHref)\b[\s\S]*?(?:>\s*\n|">)/g)) {
      links++;
      for (const word of ['nofollow', 'sponsored', 'noopener']) assert.match(tag, new RegExp(`rel=[\\s\\S]*${word}`), `${f}: ${tag.slice(0, 160)}`);
    }
  }
  assert.ok(links >= 15, `${links} buy links found`);
});
