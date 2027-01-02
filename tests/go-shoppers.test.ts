import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import go from '../pages/api/go';
import { isBotUserAgent } from '../lib/out-link';
import { parseClick } from '../lib/click-log';

const webview = (phone: string, app: string, chrome = '122.0.6261.64') =>
  `Mozilla/5.0 (Linux; Android 13; ${phone} Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/${chrome} Mobile Safari/537.36${app && ` ${app}`}`;
const phone = (model: string) => `Mozilla/5.0 (Linux; Android 7.0; ${model}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/81.0.4044.138 Mobile Safari/537.36`;

/** User agents of people that the word list alone refuses. */
const REFUSED_PEOPLE = [
  phone('CUBOT J3 PRO'),
  phone('CUBOT_X18_Plus'),
  'Mozilla/5.0 (Linux; Android 9; X20 PRO Build/P00610; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/101.0.4951.61 Mobile Safari/537.36 Instagram 237.0.0.7.102 Android (28/9; 480dpi; 1080x2115; CUBOT; X20 PRO; X20_PRO; mt6765; de_DE; 373310563)',
  webview('HTC Desire 22 pro', 'Instagram 267.0.0.18.93 Android (31/12; 480dpi; 1080x2132; HTC; HTC Desire 22 pro; htc_botdugls; qcom; de_DE; 440638617)'),
  phone('M bot 54'),
  phone('IDbot553 Build/MRA58K'),
  phone('XBot_Senior Build/O11019'),
  phone('Phantom6-Plus Build/NMF26O'),
  phone('PHANTOM PZ15 Build/PHANTOMPZ15'),
  phone('Spider 8'),
  webview('TECNO KJ5n', 'YandexSearch/7.53 YandexSearchWebView/7.53'),
  webview('Infinix X6710', 'YandexSearch/7.53 YandexSearchBrowser/7.53'),
  'Mozilla/5.0 (Linux; arm_64; Android 11; SM-M625F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/92.0.4515.159 BroPP/1.0 SA/3 YaSearchBrowser/21.81.1 YaApp_Android/21.81.1 ru.yandex.searchplugin/21.81.210801043 (samsung SM-M625F; Android 11) ZenKit/21.8.1',
  webview('V2357EA', 'T7/15.13 SP-engine/3.36.0 bd_dvt/0 baiduboxapp/15.13.0.10 (Baidu; P1 14)'),
  webview('Global3 B01', 'AWP/2.0 SogouMSE,SogouMobileBrowser/5.28.50'),
];

/** Browsers and chat apps that were never refused and must not start to be. */
const OTHER_PEOPLE = [
  'Mozilla/5.0 (Linux; arm_64; Android 14; 22126RN91Y) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.7559.77 YaBrowser/26.3.6.77.00 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36',
  // Agents that act for one person.
  'Claude-User (claude-code/2.1.86; +https://support.anthropic.com/)',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-Agent/1.0) Chrome/158.0.0.0 Safari/537.36',
  webview('SM-F966N', 'Viber/27.4.0.0'),
  webview('Pixel 8', 'WhatsApp/2.24.1.1'),
  'Mozilla/5.0 (iPhone; CPU iPhone OS 13_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 8.6.3',
];

const ROBOTS = [
  undefined,
  '',
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  // A robot that names one of the phones or apps above is still a robot.
  `${phone('CUBOT J3 PRO')} (compatible; Googlebot/2.1; +http://www.google.com/bot.html)`,
  `${phone('Spider 8')} (compatible; Bytespider)`,
  webview('SM-A405FM', 'YandexSearch/9.00 (compatible; YandexBot/3.0)'),
  phone('PetalBot'),
  phone('Googlebot'),
  'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)',
  'Mozilla/5.0 (compatible; YandexImages/3.0; +http://yandex.com/bots)',
  'Mozilla/5.0 (compatible; YandexSearchShop/1.0; +http://yandex.com/bots)',
  'Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)',
  'Sogou web spider/4.0(+http://www.sogou.com/docs/help/webmasters.htm#07)',
  'Mozilla/5.0 (Unknown; Linux x86_64) AppleWebKit/538.1 (KHTML, like Gecko) PhantomJS/2.1.1 Safari/538.1',
  'phantomas/1.11.0 (linux x64)',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0; 360Spider',
  'Mozilla/5.0 (compatible; Google-InspectionTool/1.0)',
  'Mediapartners-Google',
  'GoogleOther',
  // No robot word, only the contact page crawlers give.
  'Mozilla/5.0 (compatible; Google-NotebookLM; +https://notebooklm.google.com/)',
  'Mozilla/5.0 (compatible; heritrix/3.1.2 +http://webarchiv.cz/kontakty/)',
  // Link previews of chat apps and networks.
  'TelegramBot (like TwitterBot)',
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
  'Mozilla/5.0 (Windows NT 6.1; WOW64) AppleWebKit/534+ (KHTML, like Gecko) BingPreview/1.0b',
  'WhatsApp/2.19.330 A',
  'ViberUrlDownloader',
  'Mozilla/5.0 (compatible; vkShare; +http://vk.com/dev/Share)',
  'http.rb/3.2.0 (Mastodon/2.4.3; +https://uwu.social/)',
];

const TRACKED = 'https://s.click.aliexpress.com/e/_oABC123';
const realFetch = globalThis.fetch;
const env = { ...process.env };
before(() => {
  delete process.env.DATABASE_URL;
  delete process.env.NEON_DATABASE_URL;
  globalThis.fetch = (async () => assert.fail('a test reached for the network')) as typeof fetch;
});
after(() => {
  globalThis.fetch = realFetch;
  process.env = env;
});

/** Taps a buy button on our own page and returns what /api/go answers. */
async function tap(query: Record<string, string>, ua: string | undefined) {
  const out = { status: 0, to: '', body: '' };
  const res: any = {
    setHeader: () => res,
    status: (n: number) => ((out.status = n), res),
    send: (b: string) => ((out.body = b), res),
    redirect: (n: number, to: string) => ((out.status = n), (out.to = to), res),
  };
  await go({ method: 'GET', url: '/api/go', query, headers: { host: 'www.tryshopli.com', 'sec-fetch-site': 'same-origin', 'user-agent': ua } } as any, res);
  return out;
}

const ALIEXPRESS = { u: TRACKED };
const OTHER_STORE = { store: 'shein', oid: '123', region: 'us' };

test('a shopper whose phone or app has a robot word in its name is sent to the shop', async () => {
  for (const ua of [...REFUSED_PEOPLE, ...OTHER_PEOPLE]) {
    const ali = await tap(ALIEXPRESS, ua);
    assert.equal(ali.status, 302, ua);
    assert.match(ali.to, /^https:\/\/s\.click\.aliexpress\.com\//, ua);
    // No feed is loaded here, so the other store's answer is the region's home page.
    const other = await tap(OTHER_STORE, ua);
    assert.deepEqual([other.status, other.to], [302, '/us'], ua);
  }
});

test('a crawler, script or link preview gets no redirect, whatever phone it names', async () => {
  for (const ua of ROBOTS) {
    for (const query of [ALIEXPRESS, OTHER_STORE]) {
      const r = await tap(query, ua);
      assert.deepEqual([r.status, r.to, r.body], [403, '', 'Not for crawlers'], String(ua));
    }
  }
});

test('the buy click of such a shopper is counted, a crawler\'s is not', () => {
  const click = { product_id: '1005007168533726' };
  for (const ua of REFUSED_PEOPLE) assert.ok(parseClick(click, ua, 'DE'), ua);
  for (const ua of ROBOTS) {
    assert.equal(isBotUserAgent(ua), true, String(ua));
    assert.equal(parseClick(click, ua, 'DE'), null, String(ua));
  }
});
