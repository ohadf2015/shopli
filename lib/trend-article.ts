/**
 * Turning a rising topic into a buying guide, and the checks a draft must pass
 * before it can be published.
 *
 * The writer is a language model, so it only ever sees facts we measured:
 * live listings (price, orders, star counts), a sample of buyers' written
 * reviews, and our own search and sales readings. Everything a reader can act
 * on is then taken from those facts, not from the model: prices, star
 * histograms and how many reviews raise each point are filled in here, and a
 * quote must be a buyer's own words. The gate rejects a draft that states a
 * number we did not give it, names another shop, promises what we cannot
 * check, or is too thin to be worth a visit.
 */
import type { BlogPost, ComparedPick, Comparison } from './blog';
import type { BlogPick } from './blog-picks';

type L = { [lang: string]: string };

export interface FactReview {
  id: string;
  stars: number;
  text: string;
}

export interface FactListing {
  id: string;
  title: string;
  price: number;
  currency: string;
  /** Lifetime orders, as AliExpress reports them. */
  volume: number;
  shopName: string;
  /** Percent of buyers who left positive feedback, from the affiliate API. */
  rating?: number;
  reviews: {
    ratingCount: number;
    avgStars: number;
    histogram: [number, number, number, number, number];
    sample: FactReview[];
  } | null;
  /** Our own daily readings of the listing over the last month, when there are a few. */
  tracked?: { days: number; lowest: number; highest: number; perDay: number | null } | null;
}

export interface ArticleFacts {
  topic: string;
  region: string;
  lang: string;
  /** ISO date the listings were read. */
  measuredOn: string;
  search: { growth: number; startedOn: string | null; country: string } | null;
  sales: { perDayNow: number; perDayBefore: number; products: number } | null;
  /** Recent TikTok clips showing the product, as our daily search recorded them. */
  clips?: { count: number; topViewsPerDay: number } | null;
  listings: FactListing[];
  /** Slugs already taken, so a draft cannot overwrite another guide. */
  takenSlugs: string[];
}

export interface DraftTheme {
  text: string;
  reviewIds: string[];
}

export interface DraftPick {
  productId: string;
  label: string;
  badge: string;
  verdict: string;
  specs: string[];
  praise: DraftTheme[];
  complaints: DraftTheme[];
  quote?: { reviewId: string; text: string } | null;
}

export interface ArticleDraft {
  slug: string;
  title: string;
  metaDesc: string;
  intro: string;
  sections: Array<{ heading: string; body: string }>;
  faq: Array<{ q: string; a: string }>;
  keywords: string[];
  specLabels: string[];
  picks: DraftPick[];
}

export const MIN_LISTINGS = 3;
export const MAX_LISTINGS = 4;
export const MIN_SECTIONS = 3;
export const MIN_FAQ = 3;
/** A theme only counts when this many different buyers raise it. */
export const MIN_THEME_REVIEWS = 2;

const LANG_NAME: Record<string, string> = { en: 'English', he: 'Hebrew', fr: 'French', de: 'German', es: 'Spanish', it: 'Italian', ru: 'Russian' };
const LOCALE: Record<string, string> = { en: 'en-GB', he: 'he-IL', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT', ru: 'ru-RU' };

/** Words a guide may not use: promises we cannot check, and claims a seller makes about its own goods. */
export const BANNED: RegExp[] = [
  /guarantee/i, /unbeat\w*/i, /best ever/i, /miracle/i, /100\s?% (safe|natural)/i, /non[- ]?toxic/i, /risk[- ]free/i, /\bsafest\b/i, /\b(completely|perfectly|totally) safe\b/i,
  /we (tested|tried|used)/i, /hands[- ]on/i, /in our (test|testing)/i,
  /מובטח/, /הכי טוב בעולם/, /לא רעיל/, /garanti/i, /garantiert/i, /garantizado/i, /garantito/i, /гарант/i,
];
/** Search this many times its usual level is a rise worth writing about. */
export const RISING = 1.2;
/** Talk about our own measuring, which a shopper has no use for. */
export const DATA_TALK = /\b(sample reviews?|review sets?|reviews? overlaps?|search interest|(daily|price) readings?|price history|order tracking|our data|the (facts|dataset)|times (prior|previous|the (prior|previous)) weeks)\b/i;
/** Other shops are not named; the guide states the rule and links the listing. */
export const OTHER_SHOPS = /\b(amazon|temu|shein|ebay|etsy|walmart|target|wish\.com|five below|tiktok shop)\b/i;

const SCRIPT: Record<string, RegExp> = { he: /[֐-׿]/g, ru: /[Ѐ-ӿ]/g };

export function formatPrice(price: number, currency: string, lang: string): string {
  try {
    return new Intl.NumberFormat(LOCALE[lang] || 'en-GB', { style: 'currency', currency, maximumFractionDigits: 2 }).format(price);
  } catch {
    return `${price.toFixed(2)} ${currency}`;
  }
}

export function formatDay(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(LOCALE[lang] || 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/, '');
}

/** Percent of a listing's star ratings that are 4 or 5 stars. */
export const goodShare = (l: FactListing) =>
  l.reviews && l.reviews.ratingCount ? Math.round((100 * (l.reviews.histogram[3] + l.reviews.histogram[4])) / l.reviews.ratingCount) : 0;

/** The facts the model may quote, as the numbers a reader would see them written. */
export function allowedNumbers(f: ArticleFacts): Set<number> {
  const out = new Set<number>();
  const add = (n: number) => {
    if (!Number.isFinite(n)) return;
    out.add(Math.round(n * 100) / 100);
    out.add(Math.round(n * 10) / 10);
    out.add(Math.round(n));
  };
  const day = new Date(`${f.measuredOn}T00:00:00Z`);
  add(day.getUTCFullYear());
  add(day.getUTCFullYear() + 1);
  add(day.getUTCDate());
  if (f.search) {
    add(f.search.growth);
    add((f.search.growth - 1) * 100);
    if (f.search.startedOn) add(Number(f.search.startedOn.slice(8, 10)));
  }
  if (f.sales) {
    add(f.sales.perDayNow);
    add(f.sales.perDayBefore);
    add(f.sales.products);
  }
  if (f.clips) {
    add(f.clips.count);
    add(f.clips.topViewsPerDay);
  }
  add(f.listings.length);
  for (const l of f.listings) {
    add(l.price);
    add(l.volume);
    if (l.rating) add(l.rating);
    if (l.volume >= 1000) add(l.volume / 1000);
    if (l.tracked) [l.tracked.days, l.tracked.lowest, l.tracked.highest, l.tracked.perDay ?? NaN].forEach(add);
    if (l.reviews) {
      add(l.reviews.ratingCount);
      add(l.reviews.avgStars);
      add(l.reviews.sample.length);
      add(l.reviews.sample.filter((r) => r.stars >= 4).length);
      add(goodShare(l));
      l.reviews.histogram.forEach(add);
    }
  }
  return out;
}

/**
 * Numbers written in `text` that are not in the facts. Small whole numbers
 * (section numbering, "two minutes", star levels) are allowed; anything
 * larger, and any decimal, has to come from a measurement.
 */
export function unknownNumbers(text: string, allowed: Set<number>): string[] {
  const bad: string[] = [];
  for (const m of text.matchAll(/\d[\d,.  ']*/g)) {
    let raw = m[0].replace(/[.,]+$/, '');
    // Thousands separators in any locale; a single trailing group of 1-2 digits after a comma/dot is a decimal.
    const dec = /[.,](\d{1,2})$/.exec(raw);
    const whole = (dec ? raw.slice(0, -dec[0].length) : raw).replace(/[^\d]/g, '');
    const n = Number(dec ? `${whole}.${dec[1]}` : whole);
    if (!Number.isFinite(n)) continue;
    if (!dec && n <= 12) continue;
    // Thousands written "12k" arrive here as 12 and pass above; "12.4k" as a decimal is checked.
    if (allowed.has(Math.round(n * 100) / 100) || allowed.has(Math.round(n * 10) / 10)) continue;
    bad.push(raw);
  }
  return bad;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[“”"'’]/g, '').trim();

export interface GateResult {
  ok: boolean;
  problems: string[];
}

/** Everything a draft must satisfy before it can go live. */
export function checkDraft(d: ArticleDraft, f: ArticleFacts): GateResult {
  const p: string[] = [];
  const ids = new Map(f.listings.map((l) => [l.id, l]));

  if (f.listings.length < MIN_LISTINGS) p.push(`only ${f.listings.length} listings worth comparing`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug || '')) p.push('slug is not lower-case words joined by hyphens');
  if (f.takenSlugs.includes(d.slug)) p.push(`slug ${d.slug} is already a guide`);
  if (!d.title || d.title.length > 75) p.push('title missing or over 75 characters');
  if (!d.metaDesc || d.metaDesc.length < 90 || d.metaDesc.length > 165) p.push('meta description should be 90 to 165 characters');
  if (!d.intro || d.intro.length < 250) p.push('intro under 250 characters');
  const sections = Array.isArray(d.sections) ? d.sections : [];
  if (sections.length < MIN_SECTIONS) p.push(`${sections.length} sections, need ${MIN_SECTIONS}`);
  sections.forEach((s, i) => {
    if (!s?.heading || !s?.body || s.body.length < 300) p.push(`section ${i + 1} under 300 characters`);
  });
  const faq = Array.isArray(d.faq) ? d.faq : [];
  if (faq.length < MIN_FAQ) p.push(`${faq.length} questions, need ${MIN_FAQ}`);

  const picks = Array.isArray(d.picks) ? d.picks : [];
  if (picks.length < Math.min(MIN_LISTINGS, f.listings.length)) p.push(`compares ${picks.length} listings`);
  const seen = new Set<string>();
  for (const pk of picks) {
    if (!ids.has(pk.productId)) p.push(`pick ${pk.productId} is not one of the measured listings`);
    if (seen.has(pk.productId)) p.push(`pick ${pk.productId} appears twice`);
    seen.add(pk.productId);
    if ((pk.specs || []).length !== (d.specLabels || []).length) p.push(`pick ${pk.productId} has ${pk.specs?.length ?? 0} specs for ${d.specLabels?.length ?? 0} labels`);
    const sample = ids.get(pk.productId)?.reviews?.sample ?? [];
    if (pk.quote) {
      const r = sample.find((x) => x.id === pk.quote!.reviewId);
      if (!r || !norm(r.text).includes(norm(pk.quote.text))) p.push(`quote on ${pk.productId} is not a buyer's own words`);
    }
  }

  const prose = [d.title, d.metaDesc, d.intro, ...sections.flatMap((s) => [s.heading, s.body]), ...faq.flatMap((q) => [q.q, q.a]), ...picks.flatMap((pk) => [pk.label, pk.badge, pk.verdict, ...(pk.specs || [])])]
    .filter(Boolean)
    .join('\n');
  const allowed = allowedNumbers(f);
  const unknown = unknownNumbers(prose, allowed);
  if (unknown.length) p.push(`numbers not in the measurements: ${[...new Set(unknown)].slice(0, 6).join(', ')}`);
  for (const re of BANNED) if (re.test(prose)) p.push(`uses a claim we cannot check: ${re.source}`);
  if (OTHER_SHOPS.test(prose)) p.push('names another shop');
  const talk = DATA_TALK.exec(prose);
  if (talk) p.push(`talks about our measurements instead of the product: "${talk[0]}"`);
  // Review counts in prose would be the model's own tally; the table carries ours.
  if (/\b\d+ (of|out of) (the )?\d+ (recent )?(written )?(reviews|reviewers|buyers)\b/i.test(prose)) p.push('counts reviews in the text');
  if (/https?:\/\/|www\./i.test(prose)) p.push('contains a link');
  if (/→|·/.test(prose)) p.push('uses arrows or stacked dots');

  const script = SCRIPT[f.lang];
  const letters = prose.replace(/[^\p{L}]/gu, '').length || 1;
  if (script) {
    if ((prose.match(script) || []).length / letters < 0.6) p.push(`not written in ${LANG_NAME[f.lang]}`);
  } else if ((prose.match(/[֐-׿Ѐ-ӿ]/g) || []).length / letters > 0.05) {
    p.push(`not written in ${LANG_NAME[f.lang] || f.lang}`);
  }

  return { ok: p.length === 0, problems: p };
}

/** Themes kept only when enough distinct, real reviews back them; the count is ours. */
export function countedThemes(themes: DraftTheme[] | undefined, sample: FactReview[], lang: string): L[] {
  const real = new Set(sample.map((r) => r.id));
  return (themes || [])
    .map((t) => ({ text: t.text, n: new Set((t.reviewIds || []).filter((id) => real.has(id))).size }))
    .filter((t) => t.text && t.n >= MIN_THEME_REVIEWS)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map((t) => ({ [lang]: `${t.text} (${t.n} of ${sample.length})` }));
}

/** A checked draft as a guide the blog renders like any other. Prices and counts come from the facts. */
export function toBlogPost(d: ArticleDraft, f: ArticleFacts, publishDate: string): BlogPost {
  const lang = f.lang;
  const one = (s: string): L => ({ [lang]: s });
  const listing = new Map(f.listings.map((l) => [l.id, l]));
  const picks = d.picks.filter((pk) => listing.has(pk.productId));

  const related: BlogPick[] = picks.map((pk) => ({
    name: pk.label,
    label: one(pk.label),
    keyword: f.topic,
    productId: pk.productId,
    sellerCompare: false,
  }));

  const compared: ComparedPick[] = picks.map((pk) => {
    const l = listing.get(pk.productId)!;
    const r = l.reviews;
    const sample = r?.sample ?? [];
    const quote = pk.quote && sample.find((x) => x.id === pk.quote!.reviewId) ? one(pk.quote.text) : undefined;
    return {
      pick: pk.label,
      productId: pk.productId,
      badge: one(pk.badge),
      price: one(`${formatPrice(l.price, l.currency, lang)}, ${formatDay(f.measuredOn, lang)}`),
      specs: (pk.specs || []).map(one),
      ...(r
        ? {
            reviews: {
              ratingCount: r.ratingCount,
              avgStars: r.avgStars,
              histogram: r.histogram,
              sampled: sample.length,
              positive: sample.filter((x) => x.stars >= 4).length,
              praise: countedThemes(pk.praise, sample, lang),
              complaints: countedThemes(pk.complaints, sample, lang),
              ...(quote ? { quote } : {}),
            },
          }
        : {}),
      verdict: one(pk.verdict),
    };
  });

  const comparison: Comparison = { measuredOn: f.measuredOn, specLabels: (d.specLabels || []).map(one), picks: compared };

  return {
    slug: d.slug,
    regions: [f.region],
    category: 'comparison',
    publishDate,
    title: one(d.title),
    metaDesc: one(d.metaDesc),
    intro: one(d.intro),
    sections: d.sections.map((s) => ({ heading: one(s.heading), body: one(s.body) })),
    faq: d.faq.map((q) => ({ q: one(q.q), a: one(q.a) })),
    keywords: (d.keywords || []).slice(0, 12),
    relatedProducts: related,
    comparison,
  };
}

/** One listing per product: AliExpress shows the same written reviews on every seller of one item. The better rated seller stays. */
export function withoutTwins<T extends { reviews: { ratingCount: number; avgStars: number; sample: FactReview[] } | null }>(listings: T[]): T[] {
  const texts = (l: T) => new Set((l.reviews?.sample ?? []).map((r) => norm(r.text)).filter((t) => t.length >= 25));
  const out: T[] = [];
  for (const l of [...listings].sort((a, b) => (b.reviews?.avgStars ?? 0) - (a.reviews?.avgStars ?? 0) || (b.reviews?.ratingCount ?? 0) - (a.reviews?.ratingCount ?? 0))) {
    const mine = texts(l);
    if (!out.some((o) => [...texts(o)].filter((t) => mine.has(t)).length >= 2)) out.push(l);
  }
  return listings.filter((l) => out.includes(l));
}

/** Listings worth comparing: well rated, really sold, one per near-identical title, most ordered first. */
export function chooseListings<T extends { id: string; title: string; volume: number; rating: number; price: number }>(found: T[], max = MAX_LISTINGS): T[] {
  const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').slice(0, 5).join(' ');
  const seen = new Set<string>();
  const out: T[] = [];
  for (const p of [...found].sort((a, b) => b.volume - a.volume)) {
    if (!(p.price > 0) || seen.has(key(p.title))) continue;
    seen.add(key(p.title));
    out.push(p);
    if (out.length >= max) break;
  }
  return out;
}

/** The instruction and the facts, in one message. The reply must be JSON in the `ArticleDraft` shape. */
export function buildPrompt(f: ArticleFacts): { system: string; user: string } {
  const language = LANG_NAME[f.lang] || 'English';
  const read = f.listings.some((l) => l.reviews);
  const system = [
    `You write buying guides for Shopli, a site that compares AliExpress listings and links to them. Write in ${language} only, for shoppers in region "${f.region}".`,
    'Use only the facts in the message. Every price, count, percentage and date you write must appear in the facts. Do not add numbers from memory. Small counts like "two minutes" or section numbers are fine.',
    'Be honest and useful: what the product is, why people want it now, how to choose, ' + (read ? 'what buyers praise and complain about, ' : '') + 'who should skip it, safety where it matters (small parts, children, heat, batteries, skin; never suggest using anything that heats or charges while asleep or out of the room, even when a buyer does), and what it costs. Say plainly when few people have bought a listing.' + (read ? '' : ' You have no buyer reviews, so never say what buyers praise, report or complain about.'),
    'Write about the products, never about the facts you were given: no search interest, readings, tracking or sample, and nothing about what we do not know. A topic with no price history simply goes without one. When the facts show people are buying more of it lately, say that in plain words.',
    'Never claim we tested or used a product. Never say guaranteed, non-toxic, risk-free or anything we cannot check. Do not name any other shop or website. No links, no arrows, no stacked dots. Whole sentences.',
    'Open the intro with the answer a shopper needs, in one or two sentences, then the context. Each section body is two to four short paragraphs worth of text (300 to 900 characters). FAQ answers are one to three sentences that stand on their own, because AI assistants quote them.',
    ...(read ? ['Do not count reviews in the text ("5 of 20 reviewers"): say what buyers raise in words, because the comparison table shows our own counts.',
    'For each listing you compare, pick praise and complaint themes from its sample reviews and list the ids of the reviews that raise each theme. A quote must be copied exactly from one review, under 160 characters.'] : []),
    'Reply with one JSON object and nothing else, shaped as: {"slug": "lower-case-english-words", "title": "...", "metaDesc": "90-160 characters", "intro": "...", "sections": [{"heading": "...", "body": "..."}], "faq": [{"q": "...", "a": "..."}], "keywords": ["..."], "specLabels": ["three or four short labels"], "picks": [{"productId": "...", "label": "short name", "badge": "two to four words", "verdict": "one or two sentences", "specs": ["one value per spec label"]' + (read ? ', "praise": [{"text": "...", "reviewIds": ["..."]}], "complaints": [{"text": "...", "reviewIds": ["..."]}], "quote": {"reviewId": "...", "text": "..."}' : '') + '}]}.',
    `Write at least ${MIN_SECTIONS} sections and ${MIN_FAQ} FAQ entries, and compare every listing given. The slug is English even when the article is not, and must not be one of: ${f.takenSlugs.slice(0, 80).join(', ') || 'none'}.`,
  ].join('\n');

  const facts = {
    topic: f.topic,
    measured_on: f.measuredOn,
    ...(f.search && f.search.growth >= RISING ? { search_interest: { country: f.search.country, now_vs_weeks_before: f.search.growth, started_rising_on: f.search.startedOn } } : {}),
    // One listing's week says nothing about the product type.
    ...(f.sales && f.sales.products >= 2 ? { sales: `${f.sales.perDayNow} sold a day now, ${f.sales.perDayBefore} a day the week before, across ${f.sales.products} listings` } : {}),
    ...(f.clips ? { recent_tiktok_clips: { count: f.clips.count, views_a_day_of_the_most_watched: f.clips.topViewsPerDay } } : {}),
    listings: f.listings.map((l) => ({
      productId: l.id,
      title: l.title,
      price: formatPrice(l.price, l.currency, f.lang),
      orders_lifetime: l.volume,
      ...(l.tracked
        ? { last_month: { days: l.tracked.days, lowest_price: formatPrice(l.tracked.lowest, l.currency, f.lang), highest_price: formatPrice(l.tracked.highest, l.currency, f.lang), sold_a_day: l.tracked.perDay } }
        : {}),
      seller: l.shopName,
      ...(l.rating ? { positive_feedback_percent: l.rating } : {}),
      ...(read ? { ratings: l.reviews ? { count: l.reviews.ratingCount, average_stars: l.reviews.avgStars, stars_1_to_5: l.reviews.histogram, percent_4_or_5_stars: goodShare(l) } : null,
      sample_reviews: (l.reviews?.sample ?? []).map((r) => ({ id: r.id, stars: r.stars, text: r.text.slice(0, 400) })) } : {}),
    })),
  };
  return { system, user: JSON.stringify(facts) };
}

/** The first JSON object in a model reply, or null. */
export function parseDraft(reply: string): ArticleDraft | null {
  const start = reply.indexOf('{');
  const end = reply.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const d = JSON.parse(reply.slice(start, end + 1));
    if (!d || typeof d !== 'object') return null;
    d.slug = slugify(String(d.slug || d.title || ''));
    return d as ArticleDraft;
  } catch {
    return null;
  }
}
