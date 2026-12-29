import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { channelDrop, confirmDrops, rankDrops, readDropCandidates, type DropCandidate } from '../lib/channel-drops';
import { decodePoints, encodePoints } from '../lib/drop-card';
import { channelCardUrl, readChannelCard, type ChannelCard } from '../lib/channel-card';
import { buildDropPost, buildGuessPost, buildJumpPost, buildListPost, buildTrendPost, buildVersusPost } from '../lib/telegram';
import { DUTY_FREE_THRESHOLD_USD } from '../lib/landed-cost';
import { goByIdPath } from '../lib/out-link';
import { DROP_NEWS_DAYS, USUAL_MIN_DAYS, type PricePoint } from '../lib/verdict';
import channelCard from '../pages/api/og/channel';
import dropCard from '../pages/api/og/drop';
import photoRoute from '../pages/api/og/photo';
import sharp from 'sharp';

const TODAY = '2026-12-26';
const LINK = 'https://s.click.aliexpress.com/e/_abc';
const ago = (n: number) => new Date(Date.parse(TODAY) - n * 86_400_000).toISOString().slice(0, 10);
/** One price a day, the last one `endsAgo` days before today. */
const daily = (prices: number[], endsAgo = 1): PricePoint[] =>
  prices.map((price, i) => ({ day: ago(endsAgo + prices.length - 1 - i), price, volume: null }));
const product = (over: Partial<DropCandidate> = {}): DropCandidate => ({
  productId: '1005007001234567', title: 'מנורת שולחן מתקפלת', imageUrl: 'https://ae01.alicdn.com/kf/a.jpg', currency: 'ILS',
  rating: 97, volume: 5200, category: 'Lamps', history: daily([20, 20, 20, 20, 20, 20, 21, 20, 20, 15, 15]), ...over,
});

test('a price that fell this week is a drop, with the day it was last higher', () => {
  const drop = channelDrop(product(), 15, TODAY)!;
  assert.equal(drop.proof.wasPrice, 20);
  assert.equal(drop.proof.pct, 25);
  assert.equal(drop.proof.wasDay, ago(3));
  assert.equal(drop.isLowest, true);
  assert.deepEqual(drop.history[drop.history.length - 1], { day: TODAY, price: 15, volume: null });
});

test('a price that fell long ago and stayed there is not news', () => {
  const lowFor = (days: number) => product({ history: [...daily(Array(30).fill(20), days + 1), ...daily(Array(days).fill(15))] });
  assert.ok(channelDrop(lowFor(DROP_NEWS_DAYS - 1), 15, TODAY));
  assert.equal(channelDrop(lowFor(DROP_NEWS_DAYS), 15, TODAY), null);
});

test('no drop without a record, for a small change, or after one odd high reading', () => {
  assert.equal(channelDrop(product({ history: daily([20, 20, 15]) }), 15, TODAY), null);
  assert.equal(channelDrop(product({ history: daily(Array(12).fill(20)) }), 19, TODAY), null);
  assert.equal(channelDrop(product({ history: daily([15, 15, 15, 15, 15, 30, 15, 15, 15, 15, 15]) }), 15, TODAY), null);
  assert.equal(channelDrop(product({ history: daily(Array(USUAL_MIN_DAYS - 1).fill(20)) }), 15, TODAY), null, 'one day short of a record');
  assert.ok(channelDrop(product({ history: daily(Array(USUAL_MIN_DAYS).fill(20)) }), 15, TODAY));
});

test('a few dear days before today are not the earlier price', () => {
  // The posts of 27 December: a syringe back at its usual price after a jump, and a wig with five days on record.
  assert.equal(channelDrop(product({ history: daily([3.39, 4.39, 4.39, 13.34, 13.34]) }), 3.29, TODAY), null);
  assert.equal(channelDrop(product({ history: daily([4.39, 4.39, 4.39, 4.39, 4.39, 4.39, 4.39, 4.39, 13.34, 13.34]) }), 3.29, TODAY), null);
  assert.equal(channelDrop(product({ history: daily([79.9, 79.9, 79.9, 10.58, 10.58]) }), 10.49, TODAY), null);
  // Most days at the higher price, but it has been this cheap before.
  assert.equal(channelDrop(product({ history: daily([20, 20, 15, 20, 20, 20, 20, 20, 20, 20, 20]) }), 15, TODAY), null);
});

test('the biggest drop comes first; sent, stale, poorly rated and repeated products are left out', () => {
  const at = (price: number) => daily([...Array(10).fill(20), price]);
  const list = [
    product({ productId: '1', title: 'מנורה', history: at(17) }),
    product({ productId: '2', title: 'אוזניות', imageUrl: 'https://ae01.alicdn.com/kf/b.jpg', history: at(12) }),
    product({ productId: '3', title: 'שעון', imageUrl: 'https://ae01.alicdn.com/kf/c.jpg', history: at(10) }),
    product({ productId: '4', title: 'כבל', imageUrl: 'https://ae01.alicdn.com/kf/d.jpg', history: daily([...Array(10).fill(20), 9], 3) }),
    product({ productId: '5', title: 'תיק', imageUrl: 'https://ae01.alicdn.com/kf/e.jpg', rating: 88, history: at(9) }),
    product({ productId: '6', title: 'אוזניות', imageUrl: 'https://ae01.alicdn.com/kf/b.jpg', history: at(13) }),
  ];
  assert.deepEqual(rankDrops(list, new Set(['3']), TODAY).map((d) => d.productId), ['2', '1']);
});

test('a drop is posted at the price quoted now, or not at all', () => {
  const drops = rankDrops([product()], new Set(), TODAY);
  const id = drops[0].productId;
  assert.equal(confirmDrops(drops, new Map([[id, { price: 14 }]]), TODAY)[0].proof.pct, 30);
  assert.deepEqual(confirmDrops(drops, new Map([[id, { price: 20 }]]), TODAY), [], 'the price went back up');
  assert.deepEqual(confirmDrops(drops, new Map(), TODAY), [], 'no quote');
  assert.equal(confirmDrops(drops, new Map([[id, { price: 15, originalPrice: 30 }]]), TODAY).length, 1);
  assert.deepEqual(confirmDrops(drops, new Map([[id, { price: 15, originalPrice: 18 }]]), TODAY), [], 'an earlier price above the list price');
  assert.equal(confirmDrops(drops, new Map([[id, { price: 15, originalPrice: 15 }]]), TODAY).length, 1, 'no list price to compare with');
});

test('a drop post counts orders as the product page does, not by the stored count', () => {
  const drops = rankDrops([product({ volume: 4000 })], new Set(), TODAY);
  const caption = (volume?: number) => buildDropPost(confirmDrops(drops, new Map([[drops[0].productId, { price: 14, volume }]]), TODAY)[0]).caption;
  assert.match(caption(2300), /יותר מ-2,000 פעמים/);
  assert.doesNotMatch(caption(487), /הוזמן/);
  assert.doesNotMatch(caption(), /הוזמן/);
});

test('a database that cannot be read is an error, not a day without drops', async () => {
  const none = (() => Promise.reject(new Error('down'))) as any;
  await assert.rejects(readDropCandidates('il', null));
  await assert.rejects(readDropCandidates('il', none));
});

const drop = (over: Partial<DropCandidate> = {}, price = 15) => channelDrop(product(over), price, TODAY)!;

test('a drop post gives both prices, the day the earlier one ended and what the record shows', () => {
  const post = buildDropPost(drop(), { buyLink: LINK });
  assert.match(post.caption, /^📉 <b>₪15\.00 במקום ₪20\.00: /);
  assert.match(post.caption, /עד 23 בדצמבר המחיר היה ₪20\.00, ומאז הוא ירד ב-25%\./);
  assert.match(post.caption, /הנמוך ביותר ב-12 הימים/);
  assert.match(post.caption, /יותר מ-5,000 פעמים/);
  assert.match(post.caption, /עמלה/);
  assert.match(post.caption, /#ירידת_מחיר #אלי_אקספרס$/);
  assert.doesNotMatch(buildDropPost({ ...drop(), isLowest: false }).caption, /הנמוך ביותר/);
  assert.doesNotMatch(buildDropPost(drop({ volume: 999 })).caption, /הוזמן/);
  assert.deepEqual(post.buttons.slice(0, 2).map((b) => b.url), [
    `https://www.tryshopli.com${goByIdPath('1005007001234567', 'telegram', 'il')}`,
    'https://www.tryshopli.com/il/product/1005007001234567?utm_source=telegram&utm_medium=channel',
  ]);
  assert.equal(buildDropPost(drop()).buttons.length, 2, 'no buy button without a tracked link');
});

test('a seller code is offered only when this product alone is enough to use it', () => {
  const code = (minSpend: number | null) => ({ code: 'SAVE<5', value: 'On order over ILS 10 , get ILS 2 off', minSpend, endsAt: '2099-01-01' }) as any;
  assert.match(buildDropPost(drop(), { promo: code(10) }).caption, /<code>SAVE&lt;5<\/code>/);
  assert.doesNotMatch(buildDropPost(drop(), { promo: code(100) }).caption, /<code>/);
  assert.doesNotMatch(buildDropPost(drop(), { promo: code(null) }).caption, /<code>/);
});

test('VAT is mentioned only above the exemption', () => {
  const over = new RegExp(`מעל \\$${DUTY_FREE_THRESHOLD_USD}`);
  assert.doesNotMatch(buildDropPost(drop()).caption, over);
  assert.match(buildDropPost(drop({ history: daily([...Array(10).fill(900), 700]) }, 700)).caption, over);
});

const item = (over = {}) => ({ productId: '1005007001234567', title: 'מעמד לטלפון', price: 9.29, imageUrl: 'https://ae01.alicdn.com/x.jpg', recentPerDay: 142.4, perDay: 20.2, spanDays: 14, ...over });

test('the price quiz marks the real price and keeps it out of the text', () => {
  const post = buildGuessPost(item(), [4.1, 9.29, 20], { buyLink: LINK });
  assert.deepEqual(post.quiz!.options, ['₪4.10', '₪9.29', '₪20.00']);
  assert.equal(post.quiz!.correct, 1);
  assert.match(post.quiz!.explanation, /₪9\.29/);
  assert.doesNotMatch(post.caption + post.quiz!.question + post.buttons.map((b) => decodeURIComponent(b.url)).join(), /9\.29/);
  assert.match(post.caption, /כ-142 הזמנות ביום/);
  assert.equal(post.buttons.length, 3);
});

test('the question about two products gives the gap, not which one is dearer', () => {
  const post = buildVersusPost([item(), item({ productId: '2', title: 'מנורה', price: 15 })]);
  assert.equal(post.quiz!.correct, 1);
  assert.match(post.caption, /הפרש של ₪5\.71/);
  assert.match(post.quiz!.explanation, /מעמד לטלפון: ₪9\.29\. מנורה: ₪15\.00\./);
});

test('a jump post, a list and a trend say what was counted and claim no discount', () => {
  const jump = buildJumpPost(item());
  assert.match(jump.caption, /^🚀 <b>מ-20 ל-142 הזמנות ביום: מעמד לטלפון<\/b>/);
  const five = Array(5).fill(item());
  const list = buildListPost(five, 10);
  assert.match(list.caption, /^🛒 <b>5 דברים עד ₪10/);
  assert.match(list.caption, /5\. <a href="https:\/\/www\.tryshopli\.com\/il\/product\/1005007001234567\?utm_source=telegram&amp;utm_medium=channel">מעמד לטלפון<\/a>, <b>₪9\.29<\/b>/);
  const trend = buildTrendPost('מכונת תספורת', 'hair-clipper', five.slice(0, 3));
  assert.match(trend.buttons[0].url, /\/il\/trend\/hair-clipper\?/);
  for (const post of [jump, list, trend]) assert.doesNotMatch(post.caption, /📉|%|במקום ₪|#ירידת_מחיר/);
});

test('every post fits what Telegram takes, whatever the name', () => {
  const long = item({ title: '<b>&'.repeat(200) });
  for (const post of [
    buildDropPost(drop({ title: '<b>&'.repeat(200) }), { buyLink: LINK }),
    buildGuessPost(long, [5, 9.29, 20]), buildVersusPost([long, { ...long, price: 12 }]), buildJumpPost(long),
    buildListPost(Array(5).fill(long), 10), buildTrendPost('<b>&'.repeat(10), 'x', Array(5).fill(long)),
  ]) {
    // Telegram counts the text people see, not the tags around it.
    const text = post.caption.replace(/<\/?b>|<a href="[^"]*">|<\/a>/g, '');
    assert.doesNotMatch(text, /[<>]/);
    assert.ok(text.replace(/&(lt|gt|amp);/g, '&').length < 1024);
    if (!post.quiz) continue;
    assert.ok(post.quiz.question.length <= 300 && post.quiz.explanation.length <= 200);
    assert.ok(post.quiz.options.every((o) => o.length <= 100));
  }
});

test('a drawn card reads back from its address, and not when a part is missing', () => {
  const cards: ChannelCard[] = [
    { kind: 'guess', image: 'https://ae01.alicdn.com/a.jpg' },
    { kind: 'versus', images: ['https://ae01.alicdn.com/a.jpg', 'https://ae01.alicdn.com/b.jpg'] },
    { kind: 'jump', image: 'https://ae01.alicdn.com/a.jpg', usual: 11, now: 166 },
    { kind: 'list', title: '3 דברים עד ₪10', items: [1, 2, 3].map((n) => ({ image: `https://ae01.alicdn.com/${n}.jpg`, price: n })) },
  ];
  for (const card of cards) {
    const q = new URL(channelCardUrl(card)).searchParams;
    assert.deepEqual(readChannelCard(q), card);
    q.delete('image');
    assert.equal(readChannelCard(q), null);
  }
});

test('the prices survive the trip through the picture address, gaps included', () => {
  const history = [...daily([6.49, 6.59], 10), ...daily([5.9, 5.9])];
  assert.deepEqual(decodePoints(encodePoints(history)), history);
  assert.equal(encodePoints([]), '');
  for (const bad of [null, '', 'x', '2026-12-15', 'soon:5,1:6']) assert.deepEqual(decodePoints(bad), []);
  assert.equal(decodePoints('2026-12-15:5,1:-2,1.5:3,9999:4,2:6').length, 2);
});

test('each picture is drawn from its post’s own address, and is a 404 without the product photo', async () => {
  const { photo } = buildDropPost(drop());
  assert.ok(photo.length < 2048);
  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const saved = globalThis.fetch;
  let online = true;
  globalThis.fetch = (async (url: any) => {
    if (online && String(url).includes('alicdn.com')) return Object.defineProperty(new Response(pixel), 'url', { value: String(url) });
    throw new Error('offline');
  }) as any;
  try {
    const ok = await dropCard(new NextRequest(photo));
    assert.equal(ok.status, 200);
    assert.equal(Buffer.from(await ok.arrayBuffer()).subarray(1, 4).toString(), 'PNG');
    assert.equal((await dropCard(new NextRequest(photo.replace('was=20.00', 'was=10.00')))).status, 404);
    assert.equal((await dropCard(new NextRequest(photo.replace('ae01.alicdn.com', 'example.com')))).status, 404);
    const five = Array(5).fill(item());
    for (const post of [buildGuessPost(item(), [4.1, 9.29, 20]), buildVersusPost([item(), item({ price: 15 })]), buildJumpPost(item()), buildListPost(five, 10)]) {
      const res = await channelCard(new NextRequest(post.photo));
      assert.equal(res.status, 200);
      assert.equal(Buffer.from(await res.arrayBuffer()).subarray(1, 4).toString(), 'PNG');
      assert.equal((await channelCard(new NextRequest(post.photo.replace('ae01.alicdn.com', 'example.com')))).status, 404);
    }
    online = false;
    assert.equal((await dropCard(new NextRequest(photo))).status, 404);
  } finally {
    globalThis.fetch = saved;
  }
});

test('a photo that comes as WebP is turned into a JPEG, so its picture is drawn too', async () => {
  const webp = await sharp({ create: { width: 40, height: 40, channels: 4, background: '#f0800080' } }).webp().toBuffer();
  const { photo } = buildDropPost(drop());
  const saved = globalThis.fetch;
  const asked: string[] = [];
  const convert = async (query: Record<string, string>) => {
    const out: { status: number; body?: any } = { status: 0 };
    const res: any = { setHeader() {}, status: (s: number) => { out.status = s; return res; }, send: (b: unknown) => { out.body = b; return res; } };
    await photoRoute({ query } as any, res);
    return out;
  };
  globalThis.fetch = (async (url: any) => {
    const at = new URL(String(url));
    asked.push(at.hostname);
    if (at.hostname === 'ae01.alicdn.com') return Object.defineProperty(new Response(webp), 'url', { value: String(url) });
    if (at.pathname === '/api/og/photo') {
      const { status, body } = await convert({ url: at.searchParams.get('url')! });
      return new Response(body, { status });
    }
    throw new Error('offline');
  }) as any;
  try {
    const { status, body } = await convert({ url: 'https://ae01.alicdn.com/kf/a.jpg' });
    assert.equal(status, 200);
    assert.deepEqual([...body.subarray(0, 3)], [0xff, 0xd8, 0xff]);
    assert.equal((await dropCard(new NextRequest(photo))).status, 200);
    asked.length = 0;
    assert.equal((await convert({ url: 'https://example.com/a.jpg' })).status, 404);
    assert.equal((await convert({})).status, 404);
    assert.deepEqual(asked, [], 'only the photo hosts are ever asked');
  } finally {
    globalThis.fetch = saved;
  }
});

test('the smaller copy of a photo is asked for first, so a very large original is drawn too, and the original when there is none', async () => {
  const big = new Uint8Array(3 * 1024 * 1024 + 1).fill(1);
  const jpeg = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#f08000' } }).jpeg().toBuffer();
  const saved = globalThis.fetch;
  const run = async (small: boolean, original: Uint8Array) => {
    const asked: string[] = [];
    globalThis.fetch = (async (url: any) => {
      const at = String(url);
      if (!at.includes('alicdn.com')) throw new Error('offline');
      asked.push(at.split('/').pop()!);
      const sized = at.endsWith('_960x960.jpg');
      const res = sized && !small ? new Response('', { status: 404 }) : new Response((sized ? jpeg : original) as BodyInit);
      return Object.defineProperty(res, 'url', { value: at });
    }) as any;
    return { status: (await dropCard(new NextRequest(buildDropPost(drop()).photo))).status, asked };
  };
  try {
    assert.deepEqual(await run(true, big), { status: 200, asked: ['a.jpg_960x960.jpg'] });
    assert.deepEqual(await run(false, jpeg), { status: 200, asked: ['a.jpg_960x960.jpg', 'a.jpg'] });
    assert.equal((await run(false, big)).status, 404);
  } finally {
    globalThis.fetch = saved;
  }
});
