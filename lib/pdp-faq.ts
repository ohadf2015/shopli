import type { SearchProduct } from './aliexpress';
import { DUTY_FREE_THRESHOLD_USD, estimateLandedCost, IL_VAT_RATE } from './landed-cost';
import { CUSTOMS_COPY, FAQ_COPY, TOPIC_NOT, TOPIC_ONLY, TOPIC_WORDS, UNTRIED, type ReviewTopic } from './pdp-faq-copy';
import type { FaqItem, FaqQuote } from './pdp-faq-item';
import type { BuyerReview, ProductReviews } from './reviews';
import { isAboutDelivery, namesDrawback, sentences, summarizeReviews } from './review-summary';
import { MIN_READINGS, type PricePoint } from './verdict';

/**
 * The questions on a product page. Each one is asked only when this item's own buyer reviews or its
 * own price record answer it, so two pages never carry the same answer, and a product nobody has
 * said anything about gets no section at all.
 */

const MAX_ITEMS = 5;
const MAX_TOPICS = 4;
/** One buyer's remark is not yet an answer. */
const MIN_MENTIONS = 2;
/** Under this spread a price has not moved in any way a shopper would notice. */
const FLAT_SPREAD = 0.03;

/** Promises about the body are the buyer's own; the page does not repeat them as an answer. */
const HEALTH_CLAIM =
  /wrinkl|acne|pimple|\bscars?\b|\bpain|\bcure|heal(s|ed|ing)\b|hair (growth|loss)|weight loss|lose weight|douleur|akne|schmerz|falten|arruga|dolor|cicatri|rughe|dolore|морщин|(?<!\p{L})бол(?:ь|и|ит|ей|ью)(?!\p{L})|акне|קמטים|כאב|אקנה/iu;

const compiled = new Map<string, RegExp>();
function topicTest(topic: ReviewTopic, lang: string): RegExp | null {
  const words = (TOPIC_WORDS[topic] as Record<string, string>)[lang];
  if (!words) return null;
  const key = `${topic}|${lang}`;
  let re = compiled.get(key);
  if (!re) {
    // "~" is any ending; a "|" inside brackets belongs to its group.
    const parts = words.match(/(?:\([^)]*\)|[^|(])+/g)!.map((w) => `${w.replace(/~/g, '\\p{L}*')}(?!\\p{L})`);
    // Hebrew writes "the", "and" and "in" as part of the word.
    compiled.set(key, (re = new RegExp(`(?<!\\p{L})${lang === 'he' ? '[והבלמשכ]{0,2}' : ''}(?:${parts.join('|')})`, 'iu')));
  }
  return re;
}

const LETTER_SIZE = /(^|[\s:/])(XXS|XS|S|M|L|XL|XXL|XXXL|[2-6]XL)(?=$|[\s/(])/;

/** Each buyer once: AliExpress repeats a review for every variant it is attached to. */
function distinct(reviews: BuyerReview[]): BuyerReview[] {
  const seen = new Set<string>();
  return reviews.filter((r) => {
    const key = r.text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    return key && !seen.has(key) && seen.add(key);
  });
}

function countryName(code: string, lang: string): string {
  if (!/^[A-Z]{2}$/.test(code || '')) return '';
  try {
    const name = new Intl.DisplayNames([lang], { type: 'region' }).of(code) || '';
    return name === code ? '' : name;
  } catch {
    return '';
  }
}

interface Said {
  topic: ReviewTopic;
  reviews: number;
  quotes: Array<{ text: string; review: BuyerReview; bad: boolean }>;
}

function whatBuyersSaid(reviews: BuyerReview[], lang: string, about: string): Said[] {
  const wearable = reviews.filter((r) => LETTER_SIZE.test(r.variant || '')).length >= 2;
  const topics = (Object.keys(TOPIC_WORDS) as ReviewTopic[]).filter((t) => (wearable ? t !== 'size' && t !== 'fitsOn' : t !== 'fit') && (TOPIC_ONLY[t]?.test(about) ?? true));
  const out: Said[] = [];
  for (const topic of topics) {
    const test = topicTest(topic, lang);
    if (!test) continue;
    const quotes: Said['quotes'] = [];
    for (const review of reviews) {
      const hits = sentences(review.text).filter((s) => test.test(s) && !TOPIC_NOT[topic]?.test(s) && !isAboutDelivery(s) && !UNTRIED.test(s) && !HEALTH_CLAIM.test(s));
      if (!hits.length) continue;
      // The shortest sentence that says it is the one most about it.
      const text = hits.sort((a, b) => a.length - b.length)[0];
      quotes.push({ text, review, bad: review.stars <= 3 || namesDrawback(text) });
    }
    if (quotes.length >= MIN_MENTIONS) out.push({ topic, reviews: quotes.length, quotes });
  }
  const has = (t: ReviewTopic) => out.some((s) => s.topic === t);
  // A headphone's "noise" is its sound, and a power bank's charging is its battery.
  return out.filter((s) => !(s.topic === 'noise' && has('sound')) && !(s.topic === 'charging' && has('battery')));
}

const wordsOf = (text: string) => new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));

/** True when two sentences say the same thing in nearly the same words. */
function alike(a: string, b: string): boolean {
  const [x, y] = [wordsOf(a), wordsOf(b)];
  return [...x].filter((w) => y.has(w)).length > Math.min(x.size, y.size) * 0.6;
}

/** One that praises and one that does not, when buyers disagree; otherwise the two that get to the point. */
function pickQuotes(said: Said, used: string[], lang: string): Said['quotes'] {
  const test = topicTest(said.topic, lang)!;
  // A long sentence, or one that names the topic only at its end, is mostly about something else.
  const cost = (q: Said['quotes'][number]) => Math.max(0, q.text.length - 110) + Math.max(0, 40 - q.text.length) + q.text.search(test) - Math.min(q.review.helpful, 3) * 10;
  const free = said.quotes.filter((q) => !used.some((u) => alike(u, q.text))).sort((a, b) => cost(a) - cost(b));
  const good = free.filter((q) => !q.bad);
  const bad = free.filter((q) => q.bad);
  const other = good.length ? bad.find((q) => !alike(q.text, good[0].text)) : undefined;
  if (other) return [good[0], other];
  const second = free.slice(1).find((q) => !alike(q.text, free[0].text));
  return [free[0], second].filter((q): q is Said['quotes'][number] => !!q);
}

export interface FaqInput {
  product: Pick<SearchProduct, 'title' | 'price' | 'currency'> & { categoryPath?: string };
  reviews: ProductReviews | null;
  history: PricePoint[];
  lang: string;
  region: string;
  /** False when the price shown was read too long ago to call current. */
  priceIsCurrent: boolean;
}

export function buildPdpFaq({ product, reviews, history, lang, region, priceIsCurrent }: FaqInput): FaqItem[] {
  const copy = FAQ_COPY[lang] || FAQ_COPY.en;
  const locale = lang === 'he' ? 'he-IL' : lang === 'en' ? 'en-GB' : lang;
  const items: FaqItem[] = [];

  if (reviews) {
    const read = distinct(reviews.reviews);
    const used: string[] = [];
    const quote = (q: { text: string; review: BuyerReview }): FaqQuote => {
      used.push(q.text);
      return { text: q.text.replace(/^[^\p{L}\p{N}¿¡(]+/u, '').replace(/["“”„«»]/g, "'"), from: countryName(q.review.country, lang) };
    };
    const summary = summarizeReviews(reviews);
    const fit = summary.fit;
    const said = whatBuyersSaid(read, lang, `${product.title} ${product.categoryPath || ''}`).sort((a, b) => b.reviews - a.reviews);
    if (fit) {
      const words = said.find((s) => s.topic === 'fit');
      items.push({
        topic: 'fit',
        q: copy.q.fit,
        quotes: words ? pickQuotes(words, used, lang).slice(0, 1).map(quote) : [],
        fact: copy.fit(fit.ok, fit.small, fit.large, fit.count.toLocaleString(locale)),
        meter: [fit.small, fit.ok, fit.large],
      });
    }
    for (const s of said) {
      if (items.length >= MAX_TOPICS) break;
      if (fit && s.topic === 'fit') continue;
      const quotes = pickQuotes(s, used, lang);
      if (quotes.length) items.push({ topic: s.topic, q: copy.q[s.topic], quotes: quotes.map(quote), fact: copy.said(s.reviews, read.length), meter: [Math.round((s.reviews / read.length) * 100)] });
    }
    const concerns = summary.concerns.filter((c) => c.count >= MIN_MENTIONS);
    const downside = summary.downsides.find((d) => namesDrawback(d.text) && !used.some((u) => alike(u, d.text)) && !HEALTH_CLAIM.test(d.text));
    if (concerns.length || downside) {
      items.push({
        topic: 'complaints',
        q: copy.q.complaints,
        quotes: downside ? [quote(downside)] : [],
        fact: concerns.length ? copy.tags(concerns.map((c) => `${c.text} (${c.count.toLocaleString(locale)})`).join(', ')) : '',
      });
    }
  }

  const price = priceAnswer();
  if (price && items.length < MAX_ITEMS) items.push(price);
  const customs = customsAnswer();
  if (customs && items.length < MAX_ITEMS) items.push(customs);
  return items;

  function priceAnswer(): FaqItem | null {
    const days = history.filter((p) => p.price > 0).sort((a, b) => a.day.localeCompare(b.day));
    if (!priceIsCurrent || days.length < MIN_READINGS) return null;
    const money = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: product.currency }).format(n);
    const date = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/^1 /, lang === 'fr' ? '1er ' : '1 ');
    const low = days.reduce((a, b) => (b.price <= a.price ? b : a));
    const high = Math.max(...days.map((p) => p.price), product.price);
    const floor = Math.min(low.price, product.price);
    const fact =
      (high - floor) / high < FLAT_SPREAD
        ? copy.priceFlat(money(product.price), days.length, date(days[0].day))
        : product.price <= low.price
          ? copy.priceLowest(money(product.price), days.length, money(high))
          : copy.priceLow(money(low.price), date(low.day), days.length, money(product.price));
    return { topic: 'price', q: copy.q.price, quotes: [], fact };
  }

  // The Hebrew page has its own customs box above.
  function customsAnswer(): FaqItem | null {
    if (region !== 'ru' || !priceIsCurrent) return null;
    const est = estimateLandedCost({ price: product.price, currency: product.currency });
    if (!est || est.dutyFree) return null;
    const c = CUSTOMS_COPY.ru;
    const usd = `$${est.usdPrice.toFixed(2)}`;
    const ils = (n: number) => `${Math.round(n)} ₪`;
    return {
      topic: 'customs',
      q: c.q,
      quotes: [],
      fact: c.vat(usd, DUTY_FREE_THRESHOLD_USD, Math.round(IL_VAT_RATE * 100), ils(est.vatIls), ils(est.totalIls)),
    };
  }
}
