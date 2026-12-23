import { test } from 'node:test';
import { goByIdPath } from '../lib/out-link';
import assert from 'node:assert/strict';
import { IL_CHANNEL_ABOUT, IL_CHANNEL_TITLE, staleChannelInfo, buildCouponPost, buildPickPost, escapeHtml, hashtag, shortTitle } from '../lib/telegram';
import type { Pick, PickReason } from '../lib/picks';

function pick(over: Partial<Pick> = {}): Pick {
  return {
    productId: '1005001', title: 'Silicone Face Brush', price: 5.98, currency: 'ILS',
    imageUrl: 'https://ae01.alicdn.com/x.jpg', rating: 96, volume: 4000, category: 'Beauty', reason: 'surging' as PickReason, score: 80,
    perDay: 551, recentPerDay: 2178, surge: 3.95, spanDays: 4,
    priceNow: 5.98, priceMedian: 6.92, dropPct: 14, asOf: '2026-08-15', ...over,
  };
}

const LINK = 'https://s.click.aliexpress.com/e/_abc';

test('a post is a photo with the reason, price and why it is here', () => {
  const post = buildPickPost('us', pick(), { currencySymbol: '$' });
  assert.equal(post.photo, 'https://ae01.alicdn.com/x.jpg');
  assert.match(post.caption, /Selling fast/);
  assert.match(post.caption, /\$5\.98/);
  assert.match(post.caption, /2,178 sold a day up from 551 on a usual day/);
});

test('a price drop shows the usual price it dropped from', () => {
  const post = buildPickPost('us', pick({ reason: 'price_drop', dropPct: 28, priceMedian: 8.3 }), { currencySymbol: '$' });
  assert.match(post.caption, /usually \$8\.30/);
  assert.match(post.caption, /28% below its usual price/);
});

test('the buy button appears only with a tracked promotion link', () => {
  const withLink = buildPickPost('il', pick({ productId: '1005007001234567' }), { currencySymbol: '₪', buyLink: LINK });
  assert.deepEqual(withLink.buttons.slice(0, 2).map((b) => b.url), [`https://www.tryshopli.com${goByIdPath('1005007001234567', 'telegram', 'il')}`, 'https://www.tryshopli.com/il/product/1005007001234567?utm_source=telegram&utm_medium=channel']);
  assert.match(withLink.buttons[2].url, /^https:\/\/t\.me\/share\/url\?url=https%3A%2F%2Fwww\.tryshopli\.com/);
  const untracked = buildPickPost('il', pick(), { buyLink: 'https://www.aliexpress.com/item/1.html' });
  assert.equal(untracked.buttons.length, 2);
  assert.match(untracked.buttons[0].url, /tryshopli\.com\/il\/product\/1005001/);
});

test('the star average shows only with enough ratings, and the seller percentage never does', () => {
  assert.match(buildPickPost('us', pick(), { ratings: { stars: 4.8, count: 1240 } }).caption, /4\.8 of 5 from 1,240 ratings/);
  assert.doesNotMatch(buildPickPost('us', pick(), { ratings: { stars: 5, count: 1 } }).caption, /ratings/);
  assert.doesNotMatch(buildPickPost('us', pick({ rating: 98 })).caption, /98%/);
});

test('hashtags say why the product is here and what it is', () => {
  assert.match(buildPickPost('il', pick({ category: 'שיער וטיפוח' })).caption, /#נמכר_עכשיו #שיער_וטיפוח #אלי_אקספרס$/);
  assert.equal(hashtag("גאדג׳טים & USB-C"), '#גאדגטים_USB_C');
  assert.equal(hashtag('2026'), null);
});

test('the coupon post carries the code ready to copy, its terms and the check', () => {
  const post = buildCouponPost({
    code: 'INEEDIT30', country: 'IL', productId: '1005012293041719', title: 'סטרטר לרכב', titleEn: 'Jump starter', kind: 'car', imageUrl: 'https://x/y.jpg',
    price: 330.05, off: 101.88, currency: 'ILS', minSpend: 169.8, stars: 4.9, sold30: 157, endsAt: '2026-12-31 23:59:59', checkedOn: '2026-12-14',
  });
  assert.match(post.caption, /<code>INEEDIT30<\/code>/);
  assert.match(post.caption, /^🎟 <b>קוד קופון לאלי אקספרס: ₪101\.88 הנחה/);
  assert.match(post.caption, /₪228\.17/);
  assert.match(post.caption, /בהזמנה מעל ₪169\.80, עד 31\.12/);
  assert.match(post.caption, /#קופון #קופונים #אלי_אקספרס #לרכב$/);
  assert.ok(post.caption.length < 1024);
});

test('Israel posts are in Hebrew, use the Hebrew title and flag duty-free items', () => {
  const post = buildPickPost('il', pick(), { currencySymbol: '₪', title: 'מברשת ניקוי פנים מסיליקון' });
  assert.match(post.caption, /מזנק עכשיו/);
  assert.match(post.caption, /מברשת ניקוי פנים/);
  assert.match(post.caption, /בלי מע״מ ומכס/);
  const pricey = buildPickPost('il', pick({ price: 900 }), { currencySymbol: '₪' });
  assert.doesNotMatch(pricey.caption, /מע״מ/);
});

test('titles are escaped for HTML and cut at a word', () => {
  const post = buildPickPost('us', pick({ title: 'Cable <USB-C> & Lightning' }));
  assert.match(post.caption, /Cable &lt;USB-C&gt; &amp; Lightning/);
  assert.equal(escapeHtml('a<b'), 'a&lt;b');
  const out = shortTitle('Wireless Bluetooth Earphones With Charging Case And Noise Cancelling Microphone For Sport');
  assert.ok(out.length <= 71 && out.endsWith('…'));
});

test('captions stay under the Telegram photo caption limit', () => {
  const post = buildPickPost('il', pick({ title: 'x '.repeat(500) }), { currencySymbol: '₪', ratings: { stars: 4.9, count: 99999 }, buyLink: LINK });
  assert.ok(post.caption.length < 1024);
});

test('the channel description fits what Telegram allows', () => {
  assert.ok(IL_CHANNEL_ABOUT.length <= 255);
});

test('only the old channel name and description are replaced', () => {
  assert.deepEqual(staleChannelInfo({ title: 'עלי אקספרס דילים סודיים', description: 'דילים שווים של מציאות בלעדיות' }), { title: IL_CHANNEL_TITLE, description: IL_CHANNEL_ABOUT });
  assert.deepEqual(staleChannelInfo({ title: 'שם אחר', description: 'טקסט שלי' }), {});
});
