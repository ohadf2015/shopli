import type { Pick } from './picks';
import { SITE_URL } from './seo';
import { estimateLandedCost } from './landed-cost';
import { isPromotionLink } from './aliexpress';
import { goByIdPath } from './out-link';
import { afterCode, dayMonth, ils, type CheckedCoupon, type CouponKind } from './coupon-view';

/**
 * The daily channel posts, fed by lib/picks.ts (the same data the site uses)
 * and sent by /api/cron/telegram-daily. Each product is its own photo post with
 * a tracked AliExpress button and a button to its Shopli page.
 */

const LANG: Record<string, string> = {
  il: 'he', ru: 'ru', us: 'en', uk: 'en', eu: 'en', fr: 'fr', de: 'de', es: 'es', it: 'it',
};

const COPY: Record<string, {
  reason: Record<Pick['reason'], string>;
  perDay: (n: string) => string;
  usualPace: (n: string) => string;
  drop: (p: number, d: number) => string;
  usually: (price: string) => string;
  stars: (s: string, n: string) => string;
  tags: Record<Pick['reason'], string>;
  share: string;
  dutyFree: string;
  buy: string;
  see: string;
  disclosure: string;
}> = {
  he: {
    reason: { surging: 'מזנק עכשיו', price_drop: 'ירידת מחיר אמיתית', bestseller: 'רב מכר' },
    perDay: (n) => `${n} נמכרים ביום`,
    usualPace: (n) => `במקום ${n} בדרך כלל`,
    drop: (p, d) => `${p}% מתחת למחיר הרגיל שלו ב-${d} הימים האחרונים`,
    usually: (price) => `בדרך כלל ${price}`,
    stars: (s, n) => `${s} מתוך 5, לפי ${n} דירוגים`,
    tags: { surging: 'נמכר_עכשיו', price_drop: 'ירידת_מחיר', bestseller: 'רב_מכר' },
    share: '↗️ לשלוח לחבר',
    dutyFree: 'עד $75, בלי מע״מ ומכס',
    buy: '🛒 לקנייה באליאקספרס',
    see: '📊 מחיר וביקורות בשופלי',
    disclosure: 'שופלי מרוויחה עמלה כשקונים דרך הקישורים.',
  },
  en: {
    reason: { surging: 'Selling fast', price_drop: 'Real price drop', bestseller: 'Best seller' },
    perDay: (n) => `${n} sold a day`,
    usualPace: (n) => `up from ${n} on a usual day`,
    drop: (p, d) => `${p}% below its usual price over the last ${d} days`,
    usually: (price) => `usually ${price}`,
    stars: (s, n) => `${s} of 5 from ${n} ratings`,
    tags: { surging: 'selling_fast', price_drop: 'price_drop', bestseller: 'best_seller' },
    share: '↗️ Send to a friend',
    dutyFree: '',
    buy: '🛒 Buy on AliExpress',
    see: '📊 Price and reviews on Shopli',
    disclosure: 'Shopli earns a commission when you buy through these links.',
  },
};

const ICON: Record<Pick['reason'], string> = { surging: '🚀', price_drop: '📉', bestseller: '🏆' };

/** Telegram HTML mode only needs these three escaped. */
export function escapeHtml(text: string): string {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** AliExpress titles are keyword soup; cut at a word so the post stays readable. */
export function shortTitle(title: string, max = 70): string {
  const t = String(title).trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trim() + '…';
}

/** Fewer ratings than this say nothing about a product, so none are shown. */
const MIN_RATINGS = 10;

/** A label as one Telegram hashtag: letters, digits and underscores only. Null when nothing usable is left. */
export function hashtag(label: string): string | null {
  const tag = String(label).replace(/["'׳״]/g, '').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
  return tag && !/^\d+$/.test(tag) && tag.length <= 24 ? `#${tag}` : null;
}

const shopliUrl = (region: string, productId: string, medium: string) =>
  `${SITE_URL}/${region}/product/${productId}?utm_source=telegram&utm_medium=${medium}`;

const shareUrl = (region: string, productId: string, text: string) =>
  `https://t.me/share/url?url=${encodeURIComponent(shopliUrl(region, productId, 'share'))}&text=${encodeURIComponent(text)}`;

export interface PickPost {
  photo: string;
  caption: string;
  buttons: Array<{ text: string; url: string }>;
}

/**
 * One photo post per product, the way deal channels people actually follow
 * look: picture, a few lines of facts, and buttons instead of raw links.
 */
export function buildPickPost(
  region: string,
  p: Pick,
  { currencySymbol = '', ratings, buyLink, title, coupon }: {
    currencySymbol?: string;
    /** Star average and how many buyers gave one, from lib/review-store.ts. */
    ratings?: { stars: number; count: number } | null;
    /** A live checked code for this product, Hebrew channel only. */
    coupon?: CheckedCoupon | null;
    /** A tracked s.click promotion link; without one the post has only the Shopli button. */
    buyLink?: string;
    /** Localised title (Hebrew for il) when we have one. */
    title?: string;
  } = {}
): PickPost {
  const lang = LANG[region] === 'he' ? 'he' : 'en';
  const c = COPY[lang];
  const locale = lang === 'he' ? 'he-IL' : 'en-US';
  const money = (n: number) => `${currencySymbol}${n.toFixed(2)}`;

  const lines = [
    `${ICON[p.reason]} <b>${escapeHtml(c.reason[p.reason])}</b>`,
    `<b>${escapeHtml(shortTitle(title || p.title, 75))}</b>`,
    '',
  ];

  let priceLine = `💰 <b>${escapeHtml(money(p.price))}</b>`;
  if (p.reason === 'price_drop' && p.priceMedian && p.priceMedian > p.price) {
    priceLine += ` · ${escapeHtml(c.usually(money(p.priceMedian)))}`;
  }
  lines.push(priceLine);

  if (p.reason === 'surging') {
    const usual = Math.round(p.perDay);
    lines.push(`🔥 ${escapeHtml(c.perDay(Math.round(p.recentPerDay).toLocaleString(locale)) + (usual >= 1 ? ` ${c.usualPace(usual.toLocaleString(locale))}` : ''))}`);
  } else if (p.reason === 'price_drop') {
    lines.push(`📉 ${escapeHtml(c.drop(p.dropPct, p.spanDays))}`);
  } else if (p.perDay >= 1) {
    lines.push(`🔥 ${escapeHtml(c.perDay(Math.round(p.perDay).toLocaleString(locale)))}`);
  }

  if (ratings && ratings.count >= MIN_RATINGS && ratings.stars > 0) {
    lines.push(`⭐ ${escapeHtml(c.stars(ratings.stars.toFixed(1), ratings.count.toLocaleString(locale)))}`);
  }

  if (region === 'il' && c.dutyFree) {
    const landed = estimateLandedCost({ price: p.price, currency: p.currency });
    if (landed?.dutyFree) lines.push(`🇮🇱 ${escapeHtml(c.dutyFree)}`);
  }

  if (coupon && coupon.productId === p.productId) {
    lines.push('', `🎟 קוד קופון: <code>${escapeHtml(coupon.code)}</code>, ${escapeHtml(ils(coupon.off))} הנחה בקופה`);
  }
  const tags = [`#${c.tags[p.reason]}`, hashtag(p.category), region === 'il' ? '#אלי_אקספרס' : '#AliExpress'].filter(Boolean);
  lines.push('', escapeHtml(c.disclosure), '', tags.join(' '));

  const buttons: PickPost['buttons'] = [];
  const buyPath = isPromotionLink(buyLink) && goByIdPath(p.productId, 'telegram', region);
  if (buyPath) buttons.push({ text: c.buy, url: `${SITE_URL}${buyPath}` });
  buttons.push({ text: c.see, url: shopliUrl(region, p.productId, 'channel') });
  buttons.push({ text: c.share, url: shareUrl(region, p.productId, shortTitle(title || p.title, 75)) });

  return { photo: p.imageUrl, caption: lines.join('\n'), buttons };
}

const COUPON_TAG: Record<CouponKind, string> = {
  tools: 'כלי_עבודה', car: 'לרכב', tech: 'גאדגטים', home: 'לבית', beauty: 'טיפוח', fashion: 'אופנה', fun: 'פנאי',
};

/** The daily coupon for the Hebrew channel: a code checkout accepted, in <code> so one tap copies it. */
export function buildCouponPost(c: CheckedCoupon): PickPost {
  const terms = c.minSpend > c.off + 1 ? `בהזמנה מעל ${ils(c.minSpend)}, עד ${dayMonth(c.endsAt)}` : `בתוקף עד ${dayMonth(c.endsAt)}`;
  const caption = [
    `🎟 <b>קוד קופון לאלי אקספרס: ${ils(c.off)} הנחה</b>`,
    escapeHtml(c.title),
    '',
    `💰 <s>${ils(c.price)}</s> <b>${ils(afterCode(c))}</b>`,
    `👇 לוחצים על הקוד והוא מועתק`,
    `<code>${escapeHtml(c.code)}</code>`,
    '',
    `${terms}. מדביקים בקופה תחת Promo codes.`,
    `✅ הזנו אותו בקופה ב-${dayMonth(c.checkedOn)} עם כתובת בישראל, והמחיר ירד.`,
    '',
    COPY.he.disclosure,
    '',
    `#קופון #קופונים #אלי_אקספרס #${COUPON_TAG[c.kind]}`,
  ].join('\n');
  return {
    photo: c.imageUrl,
    caption,
    buttons: [
      { text: '🛒 לקנייה באליאקספרס', url: `${SITE_URL}${goByIdPath(c.productId, 'telegram', 'il')}` },
      { text: '🎟 לכל הקופונים', url: `${SITE_URL}/il/coupons?utm_source=telegram&utm_medium=channel` },
      { text: COPY.he.share, url: `https://t.me/share/url?url=${encodeURIComponent(`${SITE_URL}/il/coupons?utm_source=telegram&utm_medium=share`)}&text=${encodeURIComponent(`${ils(c.off)} הנחה על ${c.title}, קוד ${c.code}`)}` },
    ],
  };
}

/**
 * `chatId` is required rather than defaulting to TELEGRAM_CHANNEL_ID: the
 * caller loops regions, and a default would have posted every region's message
 * into the same channel — nine posts in eight languages, once a day, on a live
 * public channel.
 */
async function callTelegram(method: string, body: Record<string, unknown>): Promise<{ ok: boolean; error?: string; result?: any }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !body.chat_id) return { ok: false, error: 'TELEGRAM_BOT_TOKEN or chat id not set' };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    return json?.ok ? { ok: true, result: json.result } : { ok: false, error: json?.description || 'telegram rejected the message' };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'telegram request failed' };
  }
}

/** Sends the photo post; if Telegram can't fetch the image, the same post goes out as text. */
export async function sendPickPost(post: PickPost, chatId: string): Promise<{ ok: boolean; error?: string }> {
  const reply_markup = { inline_keyboard: post.buttons.map((b) => [b]) };
  const photo = post.photo
    ? await callTelegram('sendPhoto', { chat_id: chatId, photo: post.photo, caption: post.caption, parse_mode: 'HTML', reply_markup })
    : { ok: false, error: 'no image' };
  if (photo.ok) return photo;
  const text = await callTelegram('sendMessage', {
    chat_id: chatId,
    text: post.caption,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup,
  });
  return text.ok ? text : { ok: false, error: `${photo.error}; text: ${text.error}` };
}

/** What people see on the channel's page and in Telegram search. */
export const IL_CHANNEL_ABOUT =
  'קופונים לאלי אקספרס שבדקנו בקופה עם כתובת בישראל, וירידות מחיר מול המחיר הרגיל של המוצר. קופון אחד ושלוש המלצות ביום. כל הקודים: www.tryshopli.com/il/coupons';

export const IL_CHANNEL_TITLE = 'קופונים ודילים לאלי אקספרס';
const OLD_TITLE = 'עלי אקספרס דילים סודיים';
const OLD_ABOUT = 'מציאות בלעדיות';

/** Which of the channel's texts are still the old ones. A text the owner wrote since is left alone. */
export function staleChannelInfo(chat: { title?: string; description?: string }): { title?: string; description?: string } {
  return {
    ...(chat.title?.trim() === OLD_TITLE ? { title: IL_CHANNEL_TITLE } : {}),
    ...(!chat.description || chat.description.includes(OLD_ABOUT) ? { description: IL_CHANNEL_ABOUT } : {}),
  };
}

/** Replaces the channel's old name and description. Needs the bot's "change channel info" right. Returns what went wrong. */
export async function refreshChannelInfo(chatId: string): Promise<string[]> {
  const chat = await callTelegram('getChat', { chat_id: chatId });
  if (!chat.ok) return [`getChat: ${chat.error}`];
  const { title, description } = staleChannelInfo(chat.result || {});
  const done = [
    title ? await callTelegram('setChatTitle', { chat_id: chatId, title }) : null,
    description ? await callTelegram('setChatDescription', { chat_id: chatId, description }) : null,
  ];
  return done.flatMap((r) => (r && !r.ok ? [r.error || 'unknown'] : []));
}
