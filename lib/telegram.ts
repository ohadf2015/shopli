import type { Pick } from './picks';
import type { ChannelDrop } from './channel-drops';
import type { PromoCode } from './promo-code';
import { isLivePromo, promoCaveat, promoTerms } from './promo-code';
import { dropCardUrl } from './drop-card';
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

/** A drop on the Israeli channel: the price now, the price we recorded before it and until when. */
export function buildDropPost(d: ChannelDrop, { buyLink, title, promo }: { buyLink?: string; title?: string; promo?: PromoCode | null } = {}): PickPost {
  const name = shortTitle(title || d.title, 75);
  const lines = [
    `📉 <b>${escapeHtml(name)}</b>`,
    `<b>${shekels(d.price)}</b> במקום ${shekels(d.proof.wasPrice)}, ירידה של ${d.proof.pct}%`,
    '',
    `עד ${heDay(d.proof.wasDay)} המחיר היה ${shekels(d.proof.wasPrice)}.`,
  ];
  if (d.isLowest) lines.push(`זה המחיר הנמוך ביותר ב-${d.history.length} הימים שבהם רשמנו אותו.`);
  if (d.volume >= 1000) lines.push(`הוזמן באליאקספרס יותר מ-${(Math.floor(d.volume / 1000) * 1000).toLocaleString('he-IL')} פעמים.`);
  const terms = promo && isLivePromo(promo.endsAt) && promo.minSpend != null && promo.minSpend <= d.price ? promoTerms(promo, 'he') : null;
  if (terms) lines.push('', `🎟️ קוד: <code>${escapeHtml(promo!.code)}</code>, ${escapeHtml(terms)}. ${escapeHtml(promoCaveat('he'))}`);
  lines.push(...vatLine(d.price, d.currency), '', 'המחיר נבדק הבוקר, לפני משלוח. שופלי מרוויחה עמלה כשקונים דרך הקישור.', '', `#${COPY.he.tags.price_drop} ${IL_TAG}`);
  return {
    photo: dropCardUrl({ title: name, image: d.imageUrl, price: d.price, was: d.proof.wasPrice, pct: d.proof.pct, symbol: '₪', history: d.history }),
    sparePhoto: d.imageUrl,
    caption: lines.join('\n'),
    buttons: israelButtons(d.productId, buyLink, `${name}: ${shekels(d.price)} במקום ${shekels(d.proof.wasPrice)}`),
  };
}

/** The one post of a day without drops: a product people order a lot, said to be at its usual price. */
export function buildQuietDayPost(p: Pick, { buyLink, title }: { buyLink?: string; title?: string } = {}): PickPost {
  const name = shortTitle(title || p.title, 75);
  const lines = [
    'היום לא מצאנו ירידת מחיר ששווה לספר עליה.',
    'במקום זה, מוצר שמזמינים עכשיו הרבה:',
    '',
    `🔥 <b>${escapeHtml(name)}</b>`,
    `<b>${shekels(p.price)}</b>, המחיר הרגיל שלו`,
    `כ-${Math.round(p.recentPerDay).toLocaleString('he-IL')} הזמנות ביום באליאקספרס.`,
    ...vatLine(p.price, p.currency),
    '',
    'המחיר נבדק הבוקר, לפני משלוח. שופלי מרוויחה עמלה כשקונים דרך הקישור.',
    '',
    `#מבוקש_עכשיו ${IL_TAG}`,
  ];
  return { photo: p.imageUrl, caption: lines.join('\n'), buttons: israelButtons(p.productId, buyLink, `${name}: ${shekels(p.price)}`) };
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

/** Sends the photo post, with the spare photo when the drawn one fails, and as text when Telegram takes neither. */
export async function sendPickPost(post: PickPost, chatId: string): Promise<{ ok: boolean; error?: string; timedOut?: boolean }> {
  const reply_markup = { inline_keyboard: post.buttons.map((b) => [b]) };
  const message = { chat_id: chatId, caption: post.caption, parse_mode: 'HTML', reply_markup };
  const errors: string[] = [];
  // After a timeout the photo may still have gone out, so sending again could post it twice.
  if (post.sparePhoto) {
    const sent = await drawnPicture(post.photo).then(
      (file) => callTelegram('sendPhoto', message, file),
      (e) => ({ ok: false, error: String(e?.message || e), timedOut: false })
    );
    if (sent.ok || sent.timedOut) return sent;
    errors.push(sent.error || 'unknown');
    console.warn('telegram drawn picture not sent', sent.error, post.photo);
  }
  const plain = post.sparePhoto || post.photo;
  if (plain) {
    const sent = await callTelegram('sendPhoto', { ...message, photo: plain });
    if (sent.ok || sent.timedOut) return sent;
    errors.push(sent.error || 'unknown');
  }
  const text = await callTelegram('sendMessage', {
    chat_id: chatId,
    text: post.caption,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup,
  });
  return text.ok ? text : { ok: false, error: `${errors.join('; ') || 'no image'}; text: ${text.error}`, timedOut: text.timedOut };
}

/** The spare chat id belongs to the Israeli channel, so no other channel's post may fall back to it. */
export function fallbackChat(chatId: string, spare = process.env.TELEGRAM_CHANNEL_ID): string | null {
  return spare && spare !== chatId && chatId === `@${getRegion('il').tgChannel}` ? spare : null;
}

/** What people see on the channel's page and in Telegram search. */
export const IL_CHANNEL_ABOUT =
  'מוצרים מאלי אקספרס שהמחיר שלהם ירד בשבועיים האחרונים, לפי המחירים ששופלי רושמת כל יום. עד שלושה ביום. ביום בלי ירידות, מוצר מבוקש אחד במחיר הרגיל שלו. יש לנו עמלה על קניות דרך הקישורים. www.tryshopli.com/il';

export const IL_CHANNEL_TITLE = 'דילים לאלי אקספרס: ירידות מחיר אמיתיות';
const OLD_TITLES = ['עלי אקספרס דילים סודיים', 'קופונים ודילים לאלי אקספרס'];
const OLD_ABOUT = ['מציאות בלעדיות', 'שבדקנו בקופה', 'שלוש המלצות ביום'];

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
