import { test } from 'node:test';
import { goByIdPath } from '../lib/out-link';
import assert from 'node:assert/strict';
import { editPhotoPost, setChannelPicture } from '../lib/telegram';
import type { NextApiRequest, NextApiResponse } from 'next';
import correctionRoute from '../pages/api/cron/telegram-correction';
import { CORRECTION } from '../lib/channel-correction';
import { IL_CHANNEL_ABOUT, IL_CHANNEL_TITLE, staleChannelInfo, buildPickPost, escapeHtml, fallbackChat, sendPickPost, hashtag } from '../lib/telegram';
import { shortTitle } from '../lib/titles';
import { channelPicks, type Pick, type PickReason } from '../lib/picks';
import { REGIONS } from '../lib/regions';
import { rankPicks } from '../lib/ranking';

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
  assert.deepEqual(staleChannelInfo({ title: 'קופונים ודילים לאלי אקספרס', description: 'ירידות מחיר באלי אקספרס. שלוש המלצות ביום.' }), { title: IL_CHANNEL_TITLE, description: IL_CHANNEL_ABOUT });
  assert.deepEqual(staleChannelInfo({ title: 'שם אחר', description: 'קופונים שבדקנו בקופה' }), { description: IL_CHANNEL_ABOUT });
  assert.deepEqual(staleChannelInfo({ title: IL_CHANNEL_TITLE, description: 'עד שלושה ביום. ביום בלי ירידות, מוצר מבוקש אחד במחיר הרגיל שלו.' }), { description: IL_CHANNEL_ABOUT });
  assert.deepEqual(staleChannelInfo({ title: IL_CHANNEL_TITLE, description: IL_CHANNEL_ABOUT }), {});
  assert.deepEqual(staleChannelInfo({ title: 'שם אחר', description: 'טקסט שלי' }), {});
});

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

test('Spanish and Italian posts are in their language, in euros, without the Israeli import line', () => {
  const eur = { price: 16.19, priceMedian: 21.5, currency: 'EUR', dropPct: 25, spanDays: 14, category: 'Audio' };
  const cases = [
    ['es', 'Guantes calentados por USB, guantes térmicos eléctricos de esquí', /Un 25 % por debajo de su precio habitual/, /Shopli recibe una comisión/, /4,8 de 5/, 'Comprar en AliExpress'],
    ['it', 'Guanti riscaldati USB, guanti termici elettrici da sci', /25% in meno rispetto al prezzo abituale/, /Shopli riceve una commissione/, /4,8 su 5/, 'Acquista su AliExpress'],
  ] as const;
  for (const [region, title, drop, disclosure, stars, buy] of cases) {
    for (const reason of ['price_drop', 'surging', 'bestseller'] as const) {
      const post = buildPickPost(region, pick({ ...eur, reason, title, productId: '1005007001234567' }), { currencySymbol: '€', buyLink: LINK, ratings: { stars: 4.8, count: 1240 } });
      const caption = plain(post.caption);
      const everything = `${caption} ${post.buttons.map((b) => `${b.text} ${decodeURIComponent(b.url)}`).join(' ')}`;
      assert.doesNotMatch(everything, /[\u0590-\u05FF]|\$|75|🇮🇱|sold|usual price|Buy on/);
      assert.match(caption, /16,19 €/);
      assert.match(caption, disclosure);
      assert.match(caption, stars);
      assert.match(caption, /150 €/);
      if (reason === 'price_drop') assert.match(caption, drop);
      assert.ok(post.buttons[0].text.includes(buy));
      assert.equal(post.buttons[0].url, `https://www.tryshopli.com${goByIdPath('1005007001234567', 'telegram', region)}`);
      assert.ok(post.caption.length < 1024);
    }
  }
});

test('only the Israeli channel may fall back to the spare chat id', () => {
  assert.equal(fallbackChat(`@${REGIONS.il.tgChannel}`, '-100123'), '-100123');
  assert.equal(fallbackChat('@test_es', '-100123'), null);
  assert.equal(fallbackChat(`@${REGIONS.il.tgChannel}`, ''), null);
});

test('when the one-per-category list is used up, a channel gets other candidates, never a repeat', () => {
  const names = ['Silicone cable organizer', 'Wireless bluetooth earbuds', 'Plush dog toy', 'Heated ski gloves', 'Desk lamp dimmable'];
  const all = names.map((title, i) => pick({ productId: String(i + 1), title, category: 'Same', reason: 'bestseller', score: 90 - i }));
  const twin = pick({ productId: '9', title: names[0], category: 'Same', reason: 'bestseller', score: 85.5 });
  assert.deepEqual(channelPicks([twin, ...all], new Set(['1']), 3).map((p) => p.productId), ['2', '3', '4']);
  assert.deepEqual(channelPicks(all, new Set(['1', '2', '3', '4', '5']), 3), []);
});

/** Gives the Israeli channel a day without drops and one popular product, and gives back the undo. */
function quietIsraeliDay(): () => void {
  const drops = require('../lib/channel-drops');
  const ali = require('../lib/aliexpress');
  const saved = { read: drops.readDropCandidates, offers: ali.getOffers };
  drops.readDropCandidates = async () => [];
  ali.getOffers = async (ids: string[]) => ids.map((id) => ({ id, price: 10 }));
  return () => { drops.readDropCandidates = saved.read; ali.getOffers = saved.offers; };
}
const usual = (over: Partial<Pick> = {}) =>
  pick({ price: 10, priceMedian: 10, asOf: new Date().toISOString().slice(0, 10), priceSeries: Array(10).fill({ day: '2026-08-15', price: 10 }) as any, ...over });

test('a channel that refuses its posts neither stops the others nor spills into the Israeli one', async () => {
  const picks = require('../lib/picks');
  const handler = require('../pages/api/cron/telegram-daily').default;
  const saved = { read: picks.readPickCandidates, fetch: globalThis.fetch, env: { ...process.env } };
  const sent: Array<{ chat_id: string; caption?: string; text?: string }> = [];
  Object.assign(process.env, { CRON_SECRET: 's', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHANNEL_ID: '-100123' });
  delete process.env.DATABASE_URL;
  delete process.env.NEON_DATABASE_URL;
  picks.readPickCandidates = async (region: string) => {
    if (region === 'it') throw new Error('no picks table');
    return [usual({ title: `Lamp ${region}` })];
  };
  const restoreIsrael = quietIsraeliDay();
  globalThis.fetch = (async (url: string, init: any) => {
    if (!String(url).includes('api.telegram.org')) throw new Error('offline');
    const body = JSON.parse(init.body);
    if (/send/.test(String(url))) sent.push(body);
    const ok = body.chat_id !== '@test_es';
    return { json: async () => (ok ? { ok, result: { title: 'x', description: 'y' } } : { ok, description: 'chat not found' }) };
  }) as any;
  let status = 0;
  let body: any;
  const res: any = { setHeader() {}, status: (s: number) => { status = s; return res; }, json: (b: unknown) => { body = b; return res; } };
  const own = { es: REGIONS.es.tgChannel, it: REGIONS.it.tgChannel };
  try {
    delete REGIONS.es.tgChannel;
    delete REGIONS.it.tgChannel;
    await handler({ headers: { authorization: 'Bearer s' }, query: { dry: '1' } }, res);
    assert.deepEqual(body.targets, ['il'], 'a region without a channel is skipped');
    REGIONS.es.tgChannel = 'test_es';
    REGIONS.it.tgChannel = 'test_it';
    await handler({ headers: { authorization: 'Bearer s' }, query: { count: '1' } }, res);
  } finally {
    restoreIsrael();
    REGIONS.es.tgChannel = own.es;
    REGIONS.it.tgChannel = own.it;
    picks.readPickCandidates = saved.read;
    globalThis.fetch = saved.fetch;
    process.env = saved.env;
  }
  assert.match(body.results.il, /^sent 1\/1/);
  assert.match(body.results.it, /^failed: .*no picks table/);
  assert.match(body.results.es, /^failed: chat not found/);
  assert.equal(status, 500);
  assert.deepEqual([...new Set(sent.map((m) => m.chat_id))].sort(), ['@test_es', `@${REGIONS.il.tgChannel}`].sort());
});

test('while the ranked list lasts, the channel gets exactly its unsent products in order', () => {
  const all = [
    pick({ productId: 'Y', title: 'Desk lamp dimmable office', category: 'a', reason: 'surging', score: 90 }),
    pick({ productId: 'X', title: 'Heated ski gloves usb winter', category: 'b', reason: 'surging', score: 80 }),
    pick({ productId: 'Z', title: 'Heated ski gloves usb winter thermal', category: 'c', reason: 'price_drop', score: 50 }),
    pick({ productId: 'W', title: 'Plush dog toy squeaky', category: 'd', reason: 'bestseller', score: 40 }),
  ];
  const ids = (list: Pick[]) => list.map((p) => p.productId);
  assert.deepEqual(ids(channelPicks(all, new Set(), 3)), ['Y', 'Z', 'W']);
  assert.deepEqual(ids(channelPicks(all, new Set(), 3)), ids(rankPicks(all, { limit: 60 }).slice(0, 3)));
  assert.deepEqual(ids(channelPicks(all, new Set(['Y']), 2)), ['Z', 'W']);
});

/** Runs the daily job against a fake network and gives back its answer. */
async function runDaily(fetchFake: (url: string, init: any) => Promise<any>, env: Record<string, string>) {
  const saved = { fetch: globalThis.fetch, env: { ...process.env } };
  delete process.env.DATABASE_URL;
  delete process.env.NEON_DATABASE_URL;
  Object.assign(process.env, { CRON_SECRET: 's', TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHANNEL_ID: '-100123' }, env);
  globalThis.fetch = fetchFake as any;
  const out: { status: number; body: any } = { status: 0, body: null };
  const res: any = { setHeader() {}, status: (s: number) => { out.status = s; return res; }, json: (b: unknown) => { out.body = b; return res; } };
  try {
    await require('../pages/api/cron/telegram-daily').default({ headers: { authorization: 'Bearer s' }, query: { count: '1' } }, res);
  } finally {
    globalThis.fetch = saved.fetch;
    process.env = saved.env;
  }
  return out;
}

const timeout = () => Object.assign(new Error('timed out'), { name: 'TimeoutError' });

test('a text send that times out after a refused photo is reported as timed out', async () => {
  const saved = { fetch: globalThis.fetch, token: process.env.TELEGRAM_BOT_TOKEN };
  process.env.TELEGRAM_BOT_TOKEN = 't';
  globalThis.fetch = (async (url: string) => {
    if (url.includes('sendPhoto')) return { json: async () => ({ ok: false, description: 'bad photo' }) };
    throw timeout();
  }) as any;
  try {
    assert.equal((await sendPickPost({ photo: 'a', caption: 'c', buttons: [] }, '@c')).timedOut, true);
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = saved.token;
  }
});

test('our drawn picture is sent as a file, and the plain product photo when that fails', async () => {
  const saved = { fetch: globalThis.fetch, token: process.env.TELEGRAM_BOT_TOKEN, warn: console.warn };
  process.env.TELEGRAM_BOT_TOKEN = 't';
  const warned: string[] = [];
  console.warn = (...parts: unknown[]) => { warned.push(parts.join(' ')); };
  const tried: string[] = [];
  let picture = () => new Response('png');
  let answer = (_: string): any => ({ ok: true });
  globalThis.fetch = (async (url: string, init: any) => {
    if (!String(url).includes('api.telegram.org')) return picture();
    const file = init.body instanceof FormData;
    const photo = file ? 'file' : JSON.parse(init.body).photo ?? 'text';
    if (file) {
      assert.equal(init.headers, undefined, 'the form sets its own content type');
      assert.equal(init.body.get('chat_id'), '@c');
      assert.deepEqual(JSON.parse(init.body.get('reply_markup')), { inline_keyboard: [[{ text: 'b', url: 'u' }]] });
      assert.equal(await init.body.get('photo').text(), 'png');
    }
    tried.push(photo);
    return { json: async () => answer(photo) };
  }) as any;
  const post = { photo: 'https://www.tryshopli.com/api/og/drop?x=1', sparePhoto: 'plain', caption: 'c', buttons: [{ text: 'b', url: 'u' }] };
  try {
    assert.equal((await sendPickPost(post, '@c')).ok, true);
    assert.deepEqual(tried.splice(0), ['file']);
    answer = (photo) => ({ ok: photo === 'plain', description: 'bad photo' });
    assert.equal((await sendPickPost(post, '@c')).ok, true);
    assert.deepEqual(tried.splice(0), ['file', 'plain']);
    assert.match(warned.splice(0).join(), /bad photo/, 'the log says why the picture is missing');
    picture = () => new Response('Not found', { status: 404 });
    assert.equal((await sendPickPost(post, '@c')).ok, true);
    assert.deepEqual(tried.splice(0), ['plain']);
    assert.match(warned.splice(0).join(), /picture answered 404/);
    picture = () => { throw timeout(); };
    assert.equal((await sendPickPost(post, '@c')).ok, true, 'a slow picture is not a post that may have gone out');
    tried.length = 0;
    picture = () => new Response('png');
    answer = () => { throw timeout(); };
    assert.equal((await sendPickPost(post, '@c')).timedOut, true);
    assert.deepEqual(tried, ['file'], 'a picture that may have gone out is not followed by a second post');
  } finally {
    globalThis.fetch = saved.fetch;
    console.warn = saved.warn;
    if (saved.token === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = saved.token;
  }
});

test('a post that timed out is not sent again, is remembered as sent, and still fails the run', async () => {
  const picks = require('../lib/picks');
  const log = require('../lib/telegram-log');
  const saved = { read: picks.readPickCandidates, mark: log.markSent };
  const marked: string[] = [];
  const chats: string[] = [];
  picks.readPickCandidates = async () => [usual()];
  const restoreIsrael = quietIsraeliDay();
  log.markSent = async (_: string, item: string) => { marked.push(item); };
  try {
    const { status } = await runDaily(async (url, init) => {
      if (/sendPhoto/.test(url)) return { json: async () => ({ ok: false, description: 'bad photo' }) };
      if (/sendMessage/.test(url)) { chats.push(JSON.parse(init.body).chat_id); throw timeout(); }
      throw new Error('offline');
    }, {});
    const channels = [...new Set(Object.values(REGIONS).map((c) => c.tgChannel).filter(Boolean))].map((c) => `@${c}`);
    assert.deepEqual([...chats].sort(), [...channels].sort());
    assert.deepEqual(marked.map((m) => m.replace('extra:', '')), channels.map(() => '1005001'));
    assert.equal(status, 500);
  } finally {
    restoreIsrael();
    picks.readPickCandidates = saved.read;
    log.markSent = saved.mark;
  }
});

test('with the database down every region fails, not "no picks"', async () => {
  const { status, body } = await runDaily(async () => { throw new Error('database down'); }, { DATABASE_URL: 'postgres://u:p@db.test/shopli' });
  assert.equal(status, 500);
  assert.deepEqual(Object.keys(body.results).sort(), ['es', 'il', 'it']);
  for (const r of Object.values(body.results)) assert.match(String(r), /^failed: /);
});

const quizPost = {
  photo: 'https://www.tryshopli.com/api/og/channel?kind=guess', sparePhoto: 'https://ae01.alicdn.com/x.jpg', caption: 'רמז',
  buttons: [{ text: 'b', url: 'https://www.tryshopli.com' }], quiz: { question: 'כמה זה עולה?', options: ['₪1.00', '₪2.00'], correct: 1, explanation: '₪2.00' },
};

async function telegramCalls(refuse: (method: string, body: any) => boolean, run: () => Promise<any>) {
  const [token, real, warn] = [process.env.TELEGRAM_BOT_TOKEN, globalThis.fetch, console.warn];
  process.env.TELEGRAM_BOT_TOKEN = 't';
  console.warn = () => {};
  const calls: Array<{ method: string; body: any }> = [];
  globalThis.fetch = (async (url: any, init: any) => {
    if (!/api\.telegram\.org/.test(String(url))) return new Response(new Blob(['png']));
    const method = String(url).split('/').pop()!;
    const body = init.body instanceof FormData ? Object.fromEntries(init.body as any) : JSON.parse(init.body);
    calls.push({ method, body });
    return { json: async () => (refuse(method, body) ? { ok: false, description: 'no' } : { ok: true, result: {} }) };
  }) as any;
  try {
    return { result: await run(), calls };
  } finally {
    globalThis.fetch = real;
    console.warn = warn;
    if (token === undefined) delete process.env.TELEGRAM_BOT_TOKEN; else process.env.TELEGRAM_BOT_TOKEN = token;
  }
}

test('a quiz goes out as one message with its picture', async () => {
  const { result, calls } = await telegramCalls(() => false, () => sendPickPost(quizPost, '@c'));
  assert.ok(result.ok);
  assert.deepEqual(calls.map((c) => c.method), ['sendPoll']);
  const { body } = calls[0];
  assert.equal(body.type, 'quiz');
  assert.deepEqual(JSON.parse(body.correct_option_ids), [1]);
  assert.deepEqual(JSON.parse(body.media), { type: 'photo', media: 'attach://photo' });
  assert.ok(body.photo instanceof Blob);
  assert.equal(body.description, 'רמז');
});

test('when Telegram refuses the picture in the quiz, the picture goes first and the quiz after it', async () => {
  const { result, calls } = await telegramCalls((m, b) => m === 'sendPoll' && !!b.media, () => sendPickPost(quizPost, '@c'));
  assert.ok(result.ok);
  assert.deepEqual(calls.map((c) => c.method), ['sendPoll', 'sendPhoto', 'sendPoll']);
  assert.match(calls[1].body.caption, /^<b>כמה זה עולה\?<\/b>/);
  assert.equal(calls[2].body.media, undefined);
  const refused = await telegramCalls((m) => m === 'sendPoll', () => sendPickPost(quizPost, '@c'));
  assert.deepEqual([refused.result.ok, refused.result.timedOut], [false, true], 'the picture is out, so nobody starts over');
});

test('only a post marked silent goes out without a sound', async () => {
  const quiet = await telegramCalls(() => false, () => sendPickPost({ ...quizPost, quiz: undefined }, '@c', { silent: true }));
  assert.equal(quiet.calls[0].body.disable_notification, 'true');
  const loud = await telegramCalls(() => false, () => sendPickPost({ ...quizPost, quiz: undefined }, '@c'));
  assert.equal(loud.calls[0].body.disable_notification, undefined);
});

test('a correction edits the text and buttons of the post in place, and an edit already made counts as made', async (t) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = 't';
  t.after(() => { if (token === undefined) delete process.env.TELEGRAM_BOT_TOKEN; else process.env.TELEGRAM_BOT_TOKEN = token; });
  const calls: Array<{ url: string; body: any }> = [];
  let answer: object = { ok: true, result: {} };
  t.mock.method(globalThis, 'fetch', async (url: any, init: any) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify(answer));
  });
  const { messageId, post } = CORRECTION;
  assert.equal((await editPhotoPost('@c', messageId, post)).ok, true);
  assert.match(calls[0].url, /\/editMessageCaption$/);
  assert.equal(calls[0].body.message_id, 179);
  assert.equal(calls[0].body.caption, post.caption);
  assert.equal(calls[0].body.reply_markup.inline_keyboard.length, 3, 'an edit without the buttons would take them off');
  answer = { ok: false, description: 'Bad Request: message is not modified: specified new message content is the same' };
  assert.equal((await editPhotoPost('@c', messageId, post)).ok, true);
  answer = { ok: false, description: 'Bad Request: message to edit not found' };
  assert.equal((await editPhotoPost('@c', messageId, post)).ok, false);
});

test('the channel picture goes to Telegram as a file', async () => {
  const { result, calls } = await telegramCalls(() => false, () => setChannelPicture('@c', 'https://www.tryshopli.com/telegram-channel.jpg'));
  assert.equal(result.ok, true);
  assert.deepEqual(calls.map((c) => c.method), ['setChatPhoto']);
  assert.ok(calls[0].body.photo instanceof Blob);
});

test('the correction job turns away a caller without the secret, before Telegram hears of it', async (t) => {
  const secret = process.env.CRON_SECRET;
  process.env.CRON_SECRET = 's';
  t.after(() => { if (secret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = secret; });
  const fetched = t.mock.method(globalThis, 'fetch', async () => new Response('{"ok":true}'));
  const run = async (authorization?: string) => {
    let status = 0;
    const res: any = { setHeader() {}, status(c: number) { status = c; return res; }, json() { return res; } };
    await correctionRoute({ headers: { authorization }, query: {} } as unknown as NextApiRequest, res as NextApiResponse);
    return status;
  };
  assert.equal(await run(), 401);
  assert.equal(fetched.mock.callCount(), 0);
});
