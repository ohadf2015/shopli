// PostHog analytics — EU project 151059 (shared across products, split by $host).
// The snippet itself is injected in pages/_document.tsx; this module provides
// the typed capture helpers + a delegated click tracker for affiliate CTAs.
//
// Conversion events (trackConversion: PostHog, GA4 and the Growth Radar `growth:` twin), in funnel order:
//   search_submit { region, surface, query_length, suggestions }
//   search_suggestion_click { region, surface, suggestion_type, position, query_length, results_count, product_id }
//   search_results_viewed { region, results_count, recorded_count, store_count, live, near, query_length }
//   product_viewed { product_id, category, price, currency, region }
//   compare_next_action / share_click / wishlist_add / basket_step_open (see their helpers)
//   ask_share { product_id, region, network } / ask_answer { product_id, region, answer } / ask_answers_seen { product_id, region, yes, no }
//   affiliate_click { product, product_id, category, price, currency, region, placement, position, link_host }
//   affiliate_order_placed (server, from the AliExpress order sync; lib/affiliate-orders.ts)
//   telegram_click { link_host, region, placement } / whatsapp_click { link_host, region }
//   deal_alerts_signup_completed { form, source }
//   wishlist_alerts_signup_completed { form, region, items_count }
// Every one also carries page, page_type, page_title, referrer_host, utm_*, the visit's
// landing_page / landing_referrer_host / traffic_source, and the PostHog session
// (ph_session_id, replay_url) so a conversion in Growth Radar links to its recording.

import { GO_PATH } from './out-link';
import { viaFor } from './pdp-picks';

export const POSTHOG_KEY = 'phc_m3X2YeaZ89r7m8yQYXfc6afyrygXmJG7TegJco5H9skD';
export const POSTHOG_HOST = '/ingest';

declare global {
  interface Window {
    posthog?: {
      capture: (event: string, properties?: Record<string, unknown>) => void;
      init?: (key: string, opts: Record<string, unknown>) => void;
      register?: (props: Record<string, unknown>) => void;
      get_session_id?: () => string | undefined;
      get_distinct_id?: () => string | undefined;
      get_session_replay_url?: (opts?: { withTimestamp?: boolean; timestampLookBack?: number }) => string;
    };
    gr?: { capture: (event: string, properties?: Record<string, unknown>) => void };
    gtag?: (...args: unknown[]) => void;
  }
}

const PII_KEYS = new Set(['name', 'full_name', 'first_name', 'last_name', 'email', 'e-mail', 'mail', 'phone', 'tel', 'mobile', 'note', 'message', 'url', 'href']);

type AnalyticsWindow = Pick<Window, 'posthog' | 'gr' | 'gtag'> & {
  location?: { pathname?: string; search?: string; hostname?: string };
  document?: { title?: string; referrer?: string };
  sessionStorage?: Pick<Storage, 'getItem' | 'setItem'>;
  navigator?: { webdriver?: boolean };
};

export type PageType =
  | 'home' | 'product' | 'search' | 'guide' | 'compare' | 'mood' | 'collection' | 'wishlist'
  | 'trending' | 'trend' | 'game' | 'weekly' | 'deals' | 'landed_cost' | 'popcorn' | 'deck' | 'ask' | 'other';

/** What kind of page a path is, so every event can be split by page type. */
/**
 * The visitor id before PostHog has loaded (it loads after the page is idle, and
 * assistant visitors often click out sooner): the id handed to PostHog at init,
 * else the one PostHog stored on an earlier visit.
 */
/** Growth Radar's visitor id: its tracker once loaded, else the id it stored, else the one pre-seeded at page start. */
export function growthRadarId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const id = (window as any).gr?.distinctId?.() || localStorage.getItem('gr_did');
    return typeof id === 'string' && id ? id : undefined;
  } catch {
    return undefined;
  }
}

export function earlyDistinctId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const boot = (window as any).__shopliVid;
  if (typeof boot === 'string') return boot;
  const m = /(?:^|; )ph_phc_[\w]+_posthog=([^;]+)/.exec(document.cookie);
  if (!m) return undefined;
  try {
    const id = JSON.parse(decodeURIComponent(m[1]))?.distinct_id;
    return typeof id === 'string' ? id : undefined;
  } catch {
    return undefined;
  }
}

export function pageType(path: string): PageType {
  const p = path.split(/[?#]/)[0].replace(/\/+$/, '');
  if (p === '' || /^\/[a-z]{2}$/.test(p)) return 'home';
  const rest = p.replace(/^\/[a-z]{2}(?=\/)/, '');
  if (rest.startsWith('/product/')) return 'product';
  if (rest === '/search') return 'search';
  if (rest.startsWith('/blog') || rest.startsWith('/how-to-')) return 'guide';
  if (rest.startsWith('/compare') || rest.startsWith('/alternative')) return 'compare';
  if (rest.startsWith('/mood')) return 'mood';
  if (rest.startsWith('/collection')) return 'collection';
  if (rest === '/wishlist') return 'wishlist';
  if (rest === '/trending') return 'trending';
  if (rest === '/game') return 'game';
  if (rest === '/trend' || rest.startsWith('/trend/')) return 'trend';
  if (rest.startsWith('/weekly')) return 'weekly';
  if (rest === '/deals' || rest === '/sales' || rest === '/winter' || rest.startsWith('/aliexpress-12-12')) return 'deals';
  if (rest.startsWith('/landed')) return 'landed_cost';
  if (rest.startsWith('/popcorn')) return 'popcorn';
  if (rest === '/surprise') return 'deck';
  if (rest.startsWith('/ask/')) return 'ask';
  return 'other';
}

const SOURCE_HOSTS: Array<[RegExp, string]> = [
  [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, 'chatgpt'],
  [/(^|\.)perplexity\.ai$/, 'perplexity'],
  [/(^|\.)gemini\.google\.com$/, 'gemini'],
  [/(^|\.)claude\.ai$/, 'claude'],
  [/(^|\.)copilot\.microsoft\.com$/, 'copilot'],
  [/(^|\.)google\.[a-z.]+$/, 'google'],
  [/(^|\.)bing\.com$/, 'bing'],
  [/(^|\.)(duckduckgo\.com|yahoo\.com|yandex\.[a-z]+|ecosia\.org|brave\.com)$/, 'other_search'],
  [/(^|\.)(t\.me|telegram\.(me|org))$/, 'telegram'],
  [/(^|\.)(wa\.me|whatsapp\.com)$/, 'whatsapp'],
  [/(^|\.)(facebook\.com|instagram\.com|tiktok\.com|x\.com|t\.co|reddit\.com|pinterest\.[a-z.]+|youtube\.com)$/, 'social'],
  [/(^|\.)(mail\.google\.com|outlook\.(live|office)\.com)$/, 'email'],
];

/** Where the visit came from, in one word: an AI assistant, a search engine, a chat app, or direct. */
export function trafficSource(ctx: { landing_referrer_host?: string; utm_source?: string; utm_medium?: string }): string {
  const utm = (ctx.utm_source || '').toLowerCase();
  if (utm) {
    for (const [re, name] of SOURCE_HOSTS) if (re.test(utm) || utm === name) return name;
    if (utm === 'openai' || utm.includes('chatgpt')) return 'chatgpt';
    if (utm === 'tg') return 'telegram';
    if ((ctx.utm_medium || '').toLowerCase() === 'share') return 'share';
    if ((ctx.utm_medium || '').toLowerCase() === 'social') return 'social';
    if ((ctx.utm_medium || '').toLowerCase() === 'email' || utm === 'newsletter') return 'email';
  }
  const host = (ctx.landing_referrer_host || '').toLowerCase();
  if (!host) return utm ? 'campaign' : 'direct';
  for (const [re, name] of SOURCE_HOSTS) if (re.test(host)) return name;
  return 'referral';
}

/** The browser's PostHog id, stored with an email sign-up so mail can be joined to visits. */
export function posthogDistinctId(): string | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.posthog?.get_distinct_id?.();
  } catch {
    return undefined;
  }
}

/** The PostHog session of this visit, so a conversion opens its recording. Empty when PostHog has not loaded. */
export function sessionContext(w: Pick<AnalyticsWindow, 'posthog'>): Record<string, string> {
  const ctx: Record<string, string> = {};
  try {
    const id = w.posthog?.get_session_id?.();
    if (id) ctx.ph_session_id = id;
    const replay = w.posthog?.get_session_replay_url?.({ withTimestamp: true, timestampLookBack: 30 });
    if (id && replay) ctx.replay_url = replay;
  } catch {
    /* context is best-effort */
  }
  return ctx;
}

export function stripPii(props: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (!PII_KEYS.has(key.toLowerCase()) && value !== undefined && value !== '') safe[key] = value;
  }
  return safe;
}

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const LANDING_KEY = 'landing_context';

function utmFrom(search: string | undefined): Record<string, string> {
  const ctx: Record<string, string> = {};
  const qs = new URLSearchParams(search || '');
  for (const k of UTM_KEYS) {
    const v = qs.get(k);
    if (v) ctx[k] = v;
  }
  return ctx;
}

function externalReferrerHost(w: AnalyticsWindow): string | undefined {
  if (!w.document?.referrer) return undefined;
  const host = new URL(w.document.referrer).hostname;
  return host && host !== w.location?.hostname ? host : undefined;
}

/** The first page of this visit, stored once per tab session and never overwritten. */
export function landingContext(w: AnalyticsWindow): Record<string, string> {
  try {
    const saved = w.sessionStorage?.getItem(LANDING_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    /* storage blocked: recompute below */
  }
  const ctx: Record<string, string> = {};
  try {
    if (w.location?.pathname) ctx.landing_page = w.location.pathname;
    const host = externalReferrerHost(w);
    if (host) ctx.landing_referrer_host = host;
    Object.assign(ctx, utmFrom(w.location?.search));
    ctx.traffic_source = trafficSource(ctx);
    w.sessionStorage?.setItem(LANDING_KEY, JSON.stringify(ctx));
  } catch {
    /* context is best-effort */
  }
  return ctx;
}

export function pageContext(w: AnalyticsWindow): Record<string, unknown> {
  const ctx: Record<string, unknown> = { ...landingContext(w) };
  try {
    if (w.location?.pathname) {
      ctx.page = w.location.pathname;
      ctx.page_type = pageType(w.location.pathname);
    }
    if (ctx.page) ctx.landing_page ||= ctx.page;
    ctx.traffic_source ||= trafficSource(ctx as Record<string, string>);
    if (w.navigator?.webdriver) ctx.is_automation = true;
    Object.assign(ctx, utmFrom(w.location?.search));
    // The results page's title is the visitor's own words.
    if (w.document?.title && ctx.page_type !== 'search') ctx.page_title = String(w.document.title).slice(0, 120);
    const host = externalReferrerHost(w);
    if (host) ctx.referrer_host = host;
  } catch {
    /* context is best-effort */
  }
  return ctx;
}

/** One specific conversion event, same name in PostHog, GA4 and Growth Radar (`growth:<event>`). Never throws. */
export function trackConversion(event: string, props: Record<string, unknown> = {}, win?: AnalyticsWindow) {
  const w = win ?? (typeof window !== 'undefined' ? window : undefined);
  if (!w) return;
  const safe = stripPii({ ...pageContext(w), ...sessionContext(w), ...props });
  try { w.posthog?.capture?.(event, safe); } catch { /* analytics must never break the page */ }
  try { if (typeof w.gtag === 'function') w.gtag('event', event, safe); } catch { /* analytics must never break the page */ }
  sendToGrowth(w, `growth:${event}`, safe);
}

/**
 * gr.js loads lazily, after the page's first events (a product view fires on
 * mount), so window.gr is usually not there yet and those events were dropped.
 * Hold them and send them once the tracker appears; give up after ~15 s.
 */
const GR_WAIT_MS = 15000;
const GR_POLL_MS = 250;
const growthQueue: Array<{ event: string; props: Record<string, unknown> }> = [];
let growthTimer: ReturnType<typeof setInterval> | null = null;

function sendToGrowth(w: AnalyticsWindow, event: string, props: Record<string, unknown>) {
  try {
    if (w.gr?.capture) return void w.gr.capture(event, props);
    if (typeof window === 'undefined' || w !== (window as unknown as AnalyticsWindow)) return;
    growthQueue.push({ event, props });
    if (growthTimer) return;
    const started = Date.now();
    growthTimer = setInterval(() => {
      try {
        if (w.gr?.capture) {
          for (const q of growthQueue.splice(0)) w.gr.capture(q.event, q.props);
        } else if (Date.now() - started < GR_WAIT_MS) {
          return;
        }
      } catch { /* analytics must never break the page */ }
      growthQueue.length = 0;
      if (growthTimer) clearInterval(growthTimer);
      growthTimer = null;
    }, GR_POLL_MS);
  } catch { /* analytics must never break the page */ }
}

function capture(event: string, properties: Record<string, unknown>) {
  try {
    if (typeof window !== 'undefined' && window.posthog?.capture) {
      window.posthog.capture(event, properties);
    }
  } catch {
    /* analytics must never break the page */
  }
}

// ------------------------------------------------------------------
// Discovery surfaces (trending rail/page) — spec: t_a5202144
// Never send PII, affiliate tokens, or full outbound URLs.
// ------------------------------------------------------------------

export type TrendingSurface = 'home_rail' | 'trending_page';

/** Fire once per surface per session when the rail/page is ≥50% visible. */
export function trackTrendingView(props: {
  region: string;
  locale: string;
  surface: TrendingSurface;
  product_ids: string[];
  result_count: number;
  score_version: string;
}) {
  const key = `trending_view:${props.surface}:${props.region}`;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage?.getItem(key)) return;
    window.sessionStorage?.setItem(key, '1');
  } catch {
    /* storage blocked — still fire once per page load */
  }
  capture('trending_view', { ...props, experiment: 'trending_launch_v1', variant: 'rail' });
}

export function trackTrendingClick(props: {
  region: string;
  surface: TrendingSurface;
  product_id: string;
  rank: number;
  trend_score: number;
  trend_reason: string;
  click_target: 'pdp' | 'outbound' | 'compare' | 'share';
  price: number;
  currency: string;
  discount_pct: number;
  score_version: string;
}) {
  capture('trending_click', props);
}

// ------------------------------------------------------------------
// Share bar (mood / collection / compare / blog / PDP) — spec: t_281f2ede
// One-tap WhatsApp/Telegram/native sharing is the only realistic growth
// loop at current traffic, so every share tap is measured.
// ------------------------------------------------------------------

export type SharePageType = 'mood' | 'collection' | 'compare' | 'blog' | 'product';
export type ShareNetwork = 'whatsapp' | 'telegram' | 'native' | 'copy' | 'google_favorites';

export function trackShareClick(props: {
  page_type: SharePageType;
  network: ShareNetwork;
  region?: string;
}) {
  trackConversion('share_click', props);
}

// ------------------------------------------------------------------
// Compare-page next actions — spec: t_3315f1df
// /xx/compare bounces 97-99%; every internal next-action click (PDP, search,
// trending, deals) is the conversion signal that the new CTAs work.
// ------------------------------------------------------------------

export function trackCompareNextAction(props: {
  region: string;
  surface: 'compare_tool' | 'compare_article';
  target: 'pdp' | 'best_pick' | 'search' | 'trending' | 'deals' | 'article';
  product_id?: string;
}) {
  trackConversion('compare_next_action', props);
}

// ------------------------------------------------------------------
// Wishlist and its basket. Saves and basket steps show whether the saved
// list leads to an AliExpress visit.
// ------------------------------------------------------------------

export function trackWishlistAdd(props: { product_id: string; source: 'card' | 'kit' | 'deck' | 'pdp'; region?: string }) {
  trackConversion('wishlist_add', props);
}

// ------------------------------------------------------------------
// "Surprise me" deal deck (/{region}/surprise): one event per action, so the
// funnel deck_open > card_next > card_save / card_buy_click can be read per card kind.
// ------------------------------------------------------------------

export type DeckEvent = 'deck_open' | 'card_next' | 'card_save' | 'card_not_for_me' | 'card_buy_click';

export interface DeckEventProps {
  region: string;
  /** Cards in today's deck (deck_open) */
  pool_size?: number;
  product_id?: string;
  /** What the card's chip said: drop, sold or rated. */
  chip?: 'drop' | 'sold' | 'rated';
  /** 1-based place in this visitor's shuffled order. */
  position?: number;
  /** How the action was made. */
  input?: 'button' | 'swipe' | 'key';
  category?: string;
  price?: number;
  currency?: string;
}

export function trackDeck(event: DeckEvent, props: DeckEventProps) {
  trackConversion(event, props as unknown as Record<string, unknown>);
}

export function trackBasketStep(props: { region: string; step: number; items_count: number; product_id: string }) {
  trackConversion('basket_step_open', props);
}

/** The first move past a product's main photo, once per page view. */
export function trackGallery(props: { product_id: string; region: string; photos: number }) {
  trackConversion('product_photos_browsed', props);
}

export type PhotoPlace = 'product' | 'buyer_review' | 'guide_product' | 'guide_buyer';

/** A photo was opened large. */
export function trackPhotoOpened(props: { place: PhotoPlace; region: string; photo: number; photos: number }) {
  trackConversion('photo_opened', props);
}

/** A product page was shown: the step between landing and the click out. */
export function trackProductViewed(props: { product_id: string; category?: string; price?: number; currency?: string; region: string }) {
  trackConversion('product_viewed', { ...props, via: viaFor(props.product_id) });
}

/**
 * A search results page was shown, sent once AliExpress has answered or the visitor leaves before it does.
 * The query itself is never sent, only its length.
 */
export function trackSearchResultsViewed(props: {
  region: string;
  results_count: number;
  /** Cards shown at once from our own records. */
  recorded_count: number;
  /** Other stores' offers shown. */
  store_count: number;
  live: 'answered' | 'failed' | 'left_before';
  /** True when nothing held every word and the closest products were shown instead. */
  near: boolean;
  query_length: number;
}) {
  trackConversion('search_results_viewed', props);
}

export type SearchSurface = 'header' | 'mobile' | 'home' | 'page';

/** The search form was sent. `suggestions` is how many were on screen at that moment. */
export function trackSearchSubmit(props: { region: string; surface: SearchSurface; query_length: number; suggestions: number }) {
  trackConversion('search_submit', props);
}

/**
 * Something a search offered was opened. `suggestion_type`: product, a store's id, a page kind or all_results under
 * the field; recent, popular or surprise there before anything was typed; result for a card on the results page.
 */
export function trackSearchSuggestionClick(props: {
  region: string;
  surface: SearchSurface;
  suggestion_type: string;
  position: number;
  query_length: number;
  results_count: number;
  product_id?: string;
}) {
  trackConversion('search_suggestion_click', props);
}

/**
 * 1-based place of a product card among the cards around it, or of the anchor's own data-position.
 * Walks up to the nearest ancestor that holds more than one card, so it works for any grid or rail.
 */
export function cardPosition(card: Element | null, anchor?: Element | null): number | undefined {
  const own = Number(anchor?.getAttribute('data-position') || card?.getAttribute('data-position'));
  if (Number.isInteger(own) && own > 0) return own;
  if (!card) return undefined;
  for (let el = card.parentElement; el; el = el.parentElement) {
    const cards = Array.from(el.querySelectorAll('[data-product-id]'));
    if (cards.length > 1) {
      const i = cards.indexOf(card);
      return i >= 0 ? i + 1 : undefined;
    }
  }
  return undefined;
}

const AFFILIATE_HOST_RE = /(^|\.)aliexpress\.com$|(^|\.)s\.click\.aliexpress\.com$/;

function isAffiliateUrl(url: URL): boolean {
  return AFFILIATE_HOST_RE.test(url.hostname) || url.hostname.endsWith('.aliexpress.com');
}

function regionFromPath(path: string): string | undefined {
  const m = path.match(/^\/([a-z]{2})(?:\/|$)/);
  return m?.[1];
}

function numericPrice(raw: string | undefined | null): number | undefined {
  if (raw == null || raw === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

type TrackedAnchor = HTMLElement & { shopliTrack?: Record<string, string> };

// Click details for saved items stay off the DOM: recordings keep data-* attributes unmasked.
export const offDom = (props: Record<string, string>) => (el: TrackedAnchor | null) => {
  if (el) el.shopliTrack = props;
};

/**
 * Installs ONE delegated click listener on document that fires:
 *  - affiliate_click for any anchor pointing at AliExpress (incl. s.click short links)
 *  - telegram_click / whatsapp_click for Telegram / WhatsApp links
 * Product metadata is read from data-* attributes on the closest `[data-product-id]`
 * / `.product-card` ancestor (rendered by components/ProductCard.tsx) or the anchor
 * itself, so direct affiliate CTAs on compare/mood/PDP pages are all tracked.
 * Returns an uninstall function.
 */
export function installClickTracking(): () => void {
  const onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!anchor) return;

    let url: URL;
    // Another store's offer (lib/stores.ts): the link is looked up at redirect time.
    let store: string | null = null;
    try {
      url = new URL(anchor.href, window.location.origin);
      store = url.origin === window.location.origin && url.pathname === GO_PATH ? url.searchParams.get('store') : null;
      // For another store, keep the redirect URL: the store name says where it goes.
      if (!store && url.origin === window.location.origin && url.pathname === GO_PATH) {
        // ?id= links get their promotion link at redirect time, so the host is known.
        url = url.searchParams.get('id')
          ? new URL('https://s.click.aliexpress.com/')
          : new URL(url.searchParams.get('u') || '');
      }
    } catch {
      return;
    }

    const page = window.location.pathname;

    if (store || isAffiliateUrl(url)) {
      const card = anchor.closest('[data-product-id], .product-card') as HTMLElement | null;
      const attr = (el: HTMLElement | null, name: string) =>
        el?.getAttribute(name) || anchor.getAttribute(name) || (anchor as TrackedAnchor).shopliTrack?.[name] || undefined;
      const baseProps = {
        product: attr(card, 'data-product-title'),
        product_id: attr(card, 'data-product-id'),
        category: attr(card, 'data-category'),
        price: numericPrice(attr(card, 'data-price')),
        currency: attr(card, 'data-currency'),
        region: attr(card, 'data-region') || regionFromPath(page),
        // Which outbound button was used (e.g. collection_glance), when it says.
        placement: anchor.getAttribute('data-cta') || undefined,
        position: cardPosition(card, anchor),
        page,
        link_host: store || url.hostname,
        store: store || 'aliexpress',
        // The product-page row (instead, with, surprise) that led to this product in this tab.
        via: viaFor(attr(card, 'data-product-id')),
      };
      trackConversion('affiliate_click', baseProps);
      // Our own copy of the click, which the daily order sync matches purchases against;
      // the PostHog ids let an order event join the visit and its recording.
      // Only AliExpress orders are matched to these rows, so another store's click stays out.
      if (!store) try {
        const ph = window.posthog;
        navigator.sendBeacon?.('/api/click', JSON.stringify({
          product_id: baseProps.product_id,
          path: page,
          placement: baseProps.placement,
          session_id: ph?.get_session_id?.(),
          distinct_id: ph?.get_distinct_id?.() || earlyDistinctId(),
          gr_id: growthRadarId(),
        }));
      } catch { /* analytics must never break the page */ }
      if (card?.getAttribute('data-trending-hub') === 'true') {
        capture('trending_hub_click', baseProps);
      }
      return;
    }

    if (url.hostname === 't.me' || url.hostname === 'telegram.me') {
      trackConversion('telegram_click', { link_host: url.hostname, region: regionFromPath(page), placement: anchor.getAttribute('data-cta') || undefined });
    } else if (url.hostname === 'wa.me' || url.hostname.endsWith('.whatsapp.com')) {
      trackConversion('whatsapp_click', { link_host: url.hostname, region: regionFromPath(page) });
    }
  };

  // capture phase so we fire before any navigation/other handlers
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}

export function trackRecentlyViewedClick(props: { region: string; product_id: string; category: string; rank: number }) {
  capture('recently_viewed_click', props);
}

export function trackBecauseViewedClick(props: {
  region: string;
  product_id: string;
  source_product_id: string;
  category: string;
  rank: number;
  pick_kind: 'similar' | 'diversity';
}) {
  capture('because_viewed_click', props);
}

export function trackNotForMeClick(props: { region: string; product_id: string; category: string; surface: 'recent' | 'because' }) {
  capture('not_for_me_click', props);
}

/** The product page's picks rows came into view: once per page. */
export function trackPdpPicksView(props: { region: string; product_id: string; instead: number; with: number; surprise: number; personalized: boolean }) {
  capture('pdp_picks_view', props);
}

export function trackPdpPickClick(props: {
  region: string;
  product_id: string;
  source_product_id: string;
  row: 'instead' | 'with' | 'surprise' | 'return';
  rank: number;
  reason: string;
  personalized: boolean;
}) {
  trackConversion('pdp_pick_click', props);
}

/** The Surprise me card was opened, or asked for another find. */
/** The "Still deciding?" alternatives appeared after a visitor came back from AliExpress. */
export function trackReturnView(props: { region: string; product_id: string; away_s: number; cards: number }) {
  capture('pdp_return_view', props);
}

export function trackSurpriseReveal(props: { region: string; source_product_id: string; product_id: string; n: number }) {
  capture('surprise_reveal', props);
}
