import type { Pick } from './picks';
import type { ChannelDrop } from './channel-drops';
import type { PromoCode } from './promo-code';
import { isLivePromo, promoCaveat, promoTerms } from './promo-code';
import { dropCardUrl } from './drop-card';
import { channelCardUrl } from './channel-card';
import { SITE_URL } from './seo';
import { DUTY_FREE_THRESHOLD_USD, IL_VAT_RATE, estimateLandedCost } from './landed-cost';
import { isPromotionLink } from './aliexpress';
import { goByIdPath } from './out-link';
import { euDutyNote } from './eu-duty';
import { getRegion } from './regions';
import { headlineTitle, shortTitle } from './titles';
import { oneDecimal, priceText, type PageLang } from './page-format';

/**
 * The daily channel posts, fed by lib/picks.ts (the same data the site uses)
 * and sent by /api/cron/telegram-daily. Each product is its own photo post with
 * a tracked AliExpress button and a button to its Shopli page.
 */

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
    see: '📊 היסטוריית המחיר בשופלי',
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
    see: '📊 Price history on Shopli',
    disclosure: 'Shopli earns a commission when you buy through these links.',
  },
  es: {
    reason: { surging: 'Ventas al alza', price_drop: 'Bajada de precio real', bestseller: 'Superventas' },
    perDay: (n) => `${n} vendidos al día`,
    usualPace: (n) => `frente a ${n} en un día normal`,
    drop: (p, d) => `Un ${p} % por debajo de su precio habitual de los últimos ${d} días`,
    usually: (price) => `suele costar ${price}`,
    stars: (s, n) => `${s} de 5, según ${n} valoraciones`,
    tags: { surging: 'ventas_al_alza', price_drop: 'bajada_de_precio', bestseller: 'superventas' },
    share: '↗️ Enviar a un amigo',
    dutyFree: '',
    buy: '🛒 Comprar en AliExpress',
    see: '📊 Ver historial de precios en Shopli',
    disclosure: 'Shopli recibe una comisión si compras a través de estos enlaces.',
  },
  it: {
    reason: { surging: 'Vendite in crescita', price_drop: 'Calo di prezzo reale', bestseller: 'Tra i più venduti' },
    perDay: (n) => `${n} venduti al giorno`,
    usualPace: (n) => `contro ${n} in un giorno normale`,
    drop: (p, d) => `${p}% in meno rispetto al prezzo abituale degli ultimi ${d} giorni`,
    usually: (price) => `di solito ${price}`,
    stars: (s, n) => `${s} su 5, da ${n} valutazioni`,
    tags: { surging: 'vendite_in_crescita', price_drop: 'calo_di_prezzo', bestseller: 'piu_venduti' },
    share: '↗️ Invia a un amico',
    dutyFree: '',
    buy: '🛒 Acquista su AliExpress',
    see: '📊 Storico dei prezzi su Shopli',
    disclosure: 'Shopli riceve una commissione se acquisti tramite questi link.',
  },
};

const ICON: Record<Pick['reason'], string> = { surging: '🚀', price_drop: '📉', bestseller: '🏆' };

/** Telegram HTML mode only needs these three escaped. */
export function escapeHtml(text: string): string {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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
  /** Set when `photo` is a picture we draw ourselves: the plain one to send if that fails. */
  sparePhoto?: string;
  caption: string;
  buttons: Array<{ text: string; url: string }>;
  /** Makes the post a quiz people answer with one tap. The caption goes with it as its description. */
  quiz?: { question: string; options: string[]; correct: number; explanation: string };
}

/**
 * One photo post per product, the way deal channels people actually follow
 * look: picture, a few lines of facts, and buttons instead of raw links.
 */
export function buildPickPost(
  region: string,
  p: Pick,
  { currencySymbol = '', ratings, buyLink, title }: {
    currencySymbol?: string;
    /** Star average and how many buyers gave one, from lib/review-store.ts. */
    ratings?: { stars: number; count: number } | null;
    /** A tracked s.click promotion link; without one the post has only the Shopli button. */
    buyLink?: string;
    /** A cleaned title in the channel's language when we have one. */
    title?: string;
  } = {}
): PickPost {
  const config = getRegion(region);
  const lang: PageLang = COPY[config.lang] ? config.lang : 'en';
  const c = COPY[lang];
  const local = lang === 'es' || lang === 'it';
  const locale = local ? config.locale : lang === 'he' ? 'he-IL' : 'en-US';
  const money = (n: number) => (local ? priceText(n, p.currency || config.currency, lang) : `${currencySymbol}${n.toFixed(2)}`);
  const name = local && !title ? headlineTitle(p.title) : shortTitle(title || p.title, 75);

  const lines = [
    `${ICON[p.reason]} <b>${escapeHtml(c.reason[p.reason])}</b>`,
    `<b>${escapeHtml(name)}</b>`,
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
    lines.push(`⭐ ${escapeHtml(c.stars(oneDecimal(ratings.stars, lang, 1), ratings.count.toLocaleString(locale)))}`);
  }

  if (region === 'il' && c.dutyFree) {
    const landed = estimateLandedCost({ price: p.price, currency: p.currency });
    if (landed?.dutyFree) lines.push(`🇮🇱 ${escapeHtml(c.dutyFree)}`);
  }
  const duty = local ? euDutyNote(region, lang, p.price) : null;
  if (duty) lines.push('', `🇪🇺 ${escapeHtml(duty.note)}`);

  const tags = [`#${c.tags[p.reason]}`, hashtag(p.category), region === 'il' ? '#אלי_אקספרס' : '#AliExpress'].filter(Boolean);
  lines.push('', escapeHtml(c.disclosure), '', tags.join(' '));

  const buttons: PickPost['buttons'] = [];
  const buyPath = isPromotionLink(buyLink) && goByIdPath(p.productId, 'telegram', region);
  if (buyPath) buttons.push({ text: c.buy, url: `${SITE_URL}${buyPath}` });
  buttons.push({ text: c.see, url: shopliUrl(region, p.productId, 'channel') });
  buttons.push({ text: c.share, url: shareUrl(region, p.productId, name) });

  return { photo: p.imageUrl, caption: lines.join('\n'), buttons };
}

const shekels = (n: number) => `₪${n.toFixed(2)}`;
const heDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const IL_TAG = '#אלי_אקספרס';

function israelButtons(productId: string, buyLink: string | undefined, shareText: string): PickPost['buttons'] {
  const buyPath = isPromotionLink(buyLink) && goByIdPath(productId, 'telegram', 'il');
  return [
    ...(buyPath ? [{ text: COPY.he.buy, url: `${SITE_URL}${buyPath}` }] : []),
    { text: COPY.he.see, url: shopliUrl('il', productId, 'channel') },
    { text: COPY.he.share, url: shareUrl('il', productId, shareText) },
  ];
}

/** Above the exemption the price in the post is not what the buyer ends up paying. */
function vatLine(price: number, currency: string): string[] {
  const landed = estimateLandedCost({ price, currency });
  return landed && !landed.dutyFree ? [`🇮🇱 מעל $${DUTY_FREE_THRESHOLD_USD}, ולכן יתווסף מע״מ של ${Math.round(IL_VAT_RATE * 100)}%.`] : [];
}

const PRICE_NOTE = 'המחיר נבדק הבוקר, לפני משלוח. שופלי מרוויחה עמלה כשקונים דרך הקישורים.';
const PRICES_NOTE = 'המחירים נבדקו הבוקר, לפני משלוח. שופלי מרוויחה עמלה כשקונים דרך הקישורים.';

/** A drop on the Israeli channel: both prices in the first line, then what our record shows. */
export function buildDropPost(d: ChannelDrop, { buyLink, promo }: { buyLink?: string; promo?: PromoCode | null } = {}): PickPost {
  const name = shortTitle(d.title, 75);
  const lines = [
    `📉 <b>${shekels(d.price)} במקום ${shekels(d.proof.wasPrice)}: ${escapeHtml(name)}</b>`,
    '',
    `עד ${heDay(d.proof.wasDay)} המחיר היה ${shekels(d.proof.wasPrice)}, ומאז הוא ירד ב-${d.proof.pct}%.`,
  ];
  if (d.isLowest) lines.push(`זה המחיר הנמוך ביותר ב-${d.history.length} הימים שבהם רשמנו אותו.`);
  if (d.volume >= 1000) lines.push(`הוזמן באליאקספרס יותר מ-${(Math.floor(d.volume / 1000) * 1000).toLocaleString('he-IL')} פעמים.`);
  const terms = promo && isLivePromo(promo.endsAt) && promo.minSpend != null && promo.minSpend <= d.price ? promoTerms(promo, 'he') : null;
  if (terms) lines.push('', `🎟️ קוד: <code>${escapeHtml(promo!.code)}</code>, ${escapeHtml(terms)}. ${escapeHtml(promoCaveat('he'))}`);
  lines.push(...vatLine(d.price, d.currency), '', PRICE_NOTE, '', `#${COPY.he.tags.price_drop} ${IL_TAG}`);
  return {
    photo: dropCardUrl({ title: name, image: d.imageUrl, price: d.price, was: d.proof.wasPrice, pct: d.proof.pct, symbol: '₪', history: d.history }),
    sparePhoto: d.imageUrl,
    caption: lines.join('\n'),
    buttons: israelButtons(d.productId, buyLink, `${name}: ${shekels(d.price)} במקום ${shekels(d.proof.wasPrice)}`),
  };
}

type Priced = { productId: string; title: string; imageUrl: string; price: number };
type Moving = Priced & { recentPerDay: number };

const orders = (n: number) => Math.round(n).toLocaleString('he-IL');
const productLink = (p: Priced, max: number) =>
  `<a href="${escapeHtml(shopliUrl('il', p.productId, 'channel'))}">${escapeHtml(shortTitle(p.title, max))}</a>`;

/** Shares the channel itself: a quiz or a list is worth opening here, not on one product's page. */
const shareChannel = (text: string) => ({
  text: COPY.he.share,
  url: `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${getRegion('il').tgChannel}`)}&text=${encodeURIComponent(text)}`,
});

/** A quiz: what does this cost? `options` holds the real price and its decoys (buildPriceOptions). */
export function buildGuessPost(p: Moving, options: number[], { buyLink }: { buyLink?: string } = {}): PickPost {
  const name = shortTitle(p.title, 75);
  const question = `כמה זה עולה באלי אקספרס? ${name}`;
  return {
    photo: channelCardUrl({ kind: 'guess', image: p.imageUrl }),
    sparePhoto: p.imageUrl,
    caption: [
      `יש למוצר הזה עכשיו כ-${orders(p.recentPerDay)} הזמנות ביום. נחשו את המחיר, והתשובה תופיע מיד.`,
      '', PRICE_NOTE, '', `#חידון_מחיר ${IL_TAG}`,
    ].join('\n'),
    quiz: { question, options: options.map(shekels), correct: options.indexOf(p.price), explanation: `המחיר הבוקר: ${shekels(p.price)}, לפני משלוח.` },
    buttons: [...israelButtons(p.productId, buyLink, '').slice(0, -1), shareChannel(question)],
  };
}

/** A quiz: which of the two costs more? */
export function buildVersusPost(pair: [Moving, Moving]): PickPost {
  const names = pair.map((p) => shortTitle(p.title, 60));
  const question = 'מה עולה יותר באלי אקספרס?';
  return {
    photo: channelCardUrl({ kind: 'versus', images: [pair[0].imageUrl, pair[1].imageUrl] }),
    sparePhoto: pair[0].imageUrl,
    caption: [
      `שני מוצרים שמזמינים עכשיו הרבה, והפרש של ${shekels(Math.abs(pair[0].price - pair[1].price))} ביניהם. בחרו, והתשובה תופיע מיד.`,
      '', PRICES_NOTE, '', `#חידון_מחיר ${IL_TAG}`,
    ].join('\n'),
    quiz: {
      question,
      options: [`א. ${names[0]}`, `ב. ${names[1]}`],
      correct: pair[0].price > pair[1].price ? 0 : 1,
      explanation: `${names[0]}: ${shekels(pair[0].price)}. ${names[1]}: ${shekels(pair[1].price)}.`,
    },
    buttons: [
      ...pair.map((p, i) => ({ text: `📊 ${names[i]}`, url: shopliUrl('il', p.productId, 'channel') })),
      shareChannel(`${question} ${names[0]} או ${names[1]}?`),
    ],
  };
}

/** A product whose orders a day jumped over what is usual for it. */
export function buildJumpPost(p: Moving & { perDay: number; spanDays: number }, { buyLink }: { buyLink?: string } = {}): PickPost {
  const name = shortTitle(p.title, 75);
  const [usual, now] = [Math.round(p.perDay), Math.round(p.recentPerDay)];
  return {
    photo: channelCardUrl({ kind: 'jump', image: p.imageUrl, usual, now }),
    sparePhoto: p.imageUrl,
    caption: [
      `🚀 <b>מ-${orders(usual)} ל-${orders(now)} הזמנות ביום: ${escapeHtml(name)}</b>`,
      '',
      `זה הקצב באליאקספרס בימים האחרונים, לעומת הקצב הרגיל ב-${p.spanDays} הימים שבדקנו.`,
      `המחיר עכשיו: <b>${shekels(p.price)}</b>.`,
      '', PRICE_NOTE, '', `#מבוקש_עכשיו ${IL_TAG}`,
    ].join('\n'),
    buttons: israelButtons(p.productId, buyLink, `${name}: מ-${orders(usual)} ל-${orders(now)} הזמנות ביום באליאקספרס`),
  };
}

const numbered = (items: Priced[]) => items.map((p, i) => `${i + 1}. ${productLink(p, 60)}, <b>${shekels(p.price)}</b>`);

/** The most ordered products under a round price. */
export function buildListPost(items: Priced[], under: number): PickPost {
  const title = `${items.length} דברים עד ₪${under}`;
  return {
    // The renderer's font has no shekel sign.
    photo: channelCardUrl({ kind: 'list', title: `${items.length} דברים עד ${under} שקלים`, items: items.map((p) => ({ image: p.imageUrl, price: p.price })) }),
    sparePhoto: items[0].imageUrl,
    caption: [
      `🛒 <b>${title} שמזמינים עכשיו הכי הרבה</b>`,
      '', ...numbered(items), '',
      'לפי ההזמנות ביום של המוצרים שאנחנו עוקבים אחריהם באליאקספרס.',
      PRICES_NOTE, '', `#עד_${under}_שקל ${IL_TAG}`,
    ].join('\n'),
    buttons: [shareChannel(`${title} שמזמינים עכשיו הכי הרבה באליאקספרס`)],
  };
}

/** A product type from one of our trend pages, with the prices of its listings now. */
export function buildTrendPost(name: string, slug: string, items: Priced[]): PickPost {
  const title = `${name}: מה נמכר וכמה זה עולה`;
  return {
    photo: channelCardUrl({ kind: 'list', title: name, items: items.map((p) => ({ image: p.imageUrl, price: p.price })) }),
    sparePhoto: items[0].imageUrl,
    caption: [`🔥 <b>${escapeHtml(title)}</b>`, '', ...numbered(items), '', PRICES_NOTE, '', `#טרנד ${IL_TAG}`].join('\n'),
    buttons: [
      { text: '📊 להשוואה המלאה בשופלי', url: `${SITE_URL}/il/trend/${slug}?utm_source=telegram&utm_medium=channel` },
      shareChannel(title),
    ],
  };
}

/**
 * `chatId` is required rather than defaulting to TELEGRAM_CHANNEL_ID: the
 * caller loops regions, and a default would have posted every region's message
 * into the same channel — nine posts in eight languages, once a day, on a live
 * public channel.
 */
async function callTelegram(method: string, body: Record<string, unknown>, photo?: Blob): Promise<{ ok: boolean; error?: string; result?: any; timedOut?: boolean }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !body.chat_id) return { ok: false, error: 'TELEGRAM_BOT_TOKEN or chat id not set' };
  const form = photo && new FormData();
  if (form) {
    for (const [key, value] of Object.entries(body)) form.set(key, typeof value === 'string' ? value : JSON.stringify(value));
    form.set('photo', photo, 'post.png');
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      ...(form ? { body: form } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20_000),
    });
    const json = await res.json();
    return json?.ok ? { ok: true, result: json.result } : { ok: false, error: json?.description || 'telegram rejected the message' };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'telegram request failed', timedOut: e?.name === 'TimeoutError' };
  }
}

/** A picture of ours, fetched here and sent as a file: Telegram gives up on an address that takes a while to draw. */
async function drawnPicture(url: string): Promise<Blob> {
  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`picture answered ${res.status}`);
  return res.blob();
}

type Sent = { ok: boolean; error?: string; timedOut?: boolean };

/** Sends the photo post, with the spare photo when the drawn one fails, and as text when Telegram takes neither. */
async function sendPhotoPost(post: PickPost, chat: Record<string, unknown>): Promise<Sent> {
  const errors: string[] = [];
  const message = { ...chat, caption: post.caption, parse_mode: 'HTML', ...keyboard(post) };
  // After a timeout the photo may still have gone out, so sending again could post it twice.
  if (post.sparePhoto) {
    const sent = await withDrawnPicture(post, (file) => callTelegram('sendPhoto', message, file));
    if (sent.ok || sent.timedOut) return sent;
    errors.push(sent.error || 'unknown');
  }
  const plain = post.sparePhoto || post.photo;
  if (plain) {
    const sent = await callTelegram('sendPhoto', { ...message, photo: plain });
    if (sent.ok || sent.timedOut) return sent;
    errors.push(sent.error || 'unknown');
  }
  const text = await callTelegram('sendMessage', { ...chat, text: post.caption, parse_mode: 'HTML', disable_web_page_preview: true, ...keyboard(post) });
  return text.ok ? text : { ok: false, error: `${errors.join('; ') || 'no image'}; text: ${text.error}`, timedOut: text.timedOut };
}

const keyboard = (post: PickPost) => ({ reply_markup: { inline_keyboard: post.buttons.map((b) => [b]) } });

async function withDrawnPicture(post: PickPost, send: (file: Blob) => Promise<Sent>): Promise<Sent> {
  const sent = await drawnPicture(post.photo).then(send, (e): Sent => ({ ok: false, error: String(e?.message || e) }));
  if (!sent.ok && !sent.timedOut) console.warn('telegram drawn picture not sent', sent.error, post.photo);
  return sent;
}

/** The picture and the quiz as one message, or, when Telegram does not take that, the picture and then the quiz. */
async function sendQuiz(post: PickPost, quiz: NonNullable<PickPost['quiz']>, chat: Record<string, unknown>): Promise<Sent> {
  const poll = {
    ...chat, ...keyboard(post), type: 'quiz', question: quiz.question, options: quiz.options.map((text) => ({ text })),
    correct_option_ids: [quiz.correct], explanation: quiz.explanation,
  };
  // The file goes along in the form field "photo" (callTelegram), which is what attach:// names.
  const whole = await withDrawnPicture(post, (file) =>
    callTelegram('sendPoll', { ...poll, description: post.caption, description_parse_mode: 'HTML', media: { type: 'photo', media: 'attach://photo' } }, file));
  if (whole.ok || whole.timedOut) return whole;
  const photo = await sendPhotoPost({ ...post, caption: `<b>${escapeHtml(quiz.question)}</b>\n\n${post.caption}`, buttons: [] }, { ...chat, disable_notification: true });
  if (!photo.ok) return photo;
  const asked = await callTelegram('sendPoll', poll);
  // The picture is already in the channel, so the caller must not start over.
  return asked.ok ? asked : { ok: false, timedOut: true, error: `quiz: ${asked.error}` };
}

/** `silent` posts without a sound, so a morning with several posts rings once. */
export function sendPickPost(post: PickPost, chatId: string, { silent = false } = {}): Promise<Sent> {
  const chat = { chat_id: chatId, ...(silent ? { disable_notification: true } : {}) };
  return post.quiz ? sendQuiz(post, post.quiz, chat) : sendPhotoPost(post, chat);
}

/** Rewrites the text and the buttons under a photo post that is already in the channel. The picture stays. */
export async function editPhotoPost(chatId: string, messageId: number, { caption, buttons }: { caption: string; buttons: PickPost['buttons'] }): Promise<Sent> {
  const edited = await callTelegram('editMessageCaption', {
    chat_id: chatId, message_id: messageId, caption, parse_mode: 'HTML', reply_markup: { inline_keyboard: buttons.map((b) => [b]) },
  });
  // Telegram's answer to an edit that was already made.
  return /message is not modified/i.test(edited.error ?? '') ? { ok: true } : edited;
}

/** Puts a new picture on the channel. Needs the bot's "change channel info" right. */
export async function setChannelPicture(chatId: string, url: string): Promise<Sent> {
  return drawnPicture(url).then((file) => callTelegram('setChatPhoto', { chat_id: chatId }, file), (e): Sent => ({ ok: false, error: String(e?.message || e) }));
}

/** The spare chat id belongs to the Israeli channel, so no other channel's post may fall back to it. */
export function fallbackChat(chatId: string, spare = process.env.TELEGRAM_CHANNEL_ID): string | null {
  return spare && spare !== chatId && chatId === `@${getRegion('il').tgChannel}` ? spare : null;
}

/** What people see on the channel's page and in Telegram search. */
export const IL_CHANNEL_ABOUT =
  'ירידות מחיר אמיתיות באלי אקספרס, לפי המחירים ששופלי רושמת כל יום, ובכל בוקר עוד פוסט אחד: חידון מחיר, מוצר שההזמנות שלו קפצו או רשימה של דברים זולים. עד שלושה פוסטים ביום. יש לנו עמלה על קניות דרך הקישורים. www.tryshopli.com/il';

export const IL_CHANNEL_TITLE = 'דילים לאלי אקספרס: ירידות מחיר אמיתיות';
const OLD_TITLES = ['עלי אקספרס דילים סודיים', 'קופונים ודילים לאלי אקספרס'];
const OLD_ABOUT = ['מציאות בלעדיות', 'שבדקנו בקופה', 'שלוש המלצות ביום', 'מוצר מבוקש אחד במחיר הרגיל'];

/** Which of the channel's texts are still the old ones. A text the owner wrote since is left alone. */
export function staleChannelInfo(chat: { title?: string; description?: string }): { title?: string; description?: string } {
  return {
    ...(OLD_TITLES.includes(chat.title?.trim() ?? '') ? { title: IL_CHANNEL_TITLE } : {}),
    ...(!chat.description || OLD_ABOUT.some((t) => chat.description!.includes(t)) ? { description: IL_CHANNEL_ABOUT } : {}),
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
