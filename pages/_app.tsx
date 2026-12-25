import type { AppProps } from 'next/app';
import Head from 'next/head';
import Script from 'next/script';
import Router, { useRouter } from 'next/router';
import { useEffect } from 'react';
import { Assistant, Space_Grotesk, Space_Mono } from 'next/font/google';
import '../styles/globals.css';
import '../styles/polish.css';
import { organizationJsonLd } from '../lib/seo';
import { installClickTracking, landingContext, pageType } from '../lib/analytics';
import { revealCards } from '../lib/reveal-cards';
import { installSamePageLinks } from '../lib/same-page';
import { warmProductLinks } from '../lib/warm-links';
import { skipPrefetchForCrawlers } from '../lib/crawler-prefetch';
import { getRegion, isHebrewRootPath } from '../lib/regions';
import Footer from '../components/Footer';
import RouteProgress from '../components/RouteProgress';
import WebMcp from '../components/WebMcp';

// Self-hosted so there is no render-blocking round trip to fonts.googleapis.com,
// and so Next can emit size-adjusted fallback metrics (swap without the shift).
// Only Assistant: globals.css sets body to system-ui and uses Assistant for
// Hebrew, so the Inter that used to load alongside it was never applied.
const assistant = Assistant({
  subsets: ['hebrew', 'latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-assistant',
  display: 'swap',
});

// Display face for headings in the neo-brutalist look (Latin regions only;
// Hebrew keeps Assistant, which Space Grotesk has no glyphs for).
const display = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-display',
  display: 'swap',
});

// Prices and the price-check receipt. Digits only need Latin; not preloaded
// so it never competes with the hero image for the first paint.
const mono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-mono',
  display: 'swap',
  preload: false,
});

if (typeof window !== 'undefined') skipPrefetchForCrawlers(Router, navigator.userAgent);

/** Region from the URL — same rule the lang/dir effect below uses. */
function regionFromPath(asPath?: string, query?: unknown): string {
  const q = Array.isArray(query) ? query[0] : query;
  if (typeof q === 'string' && q) return q;
  const m = asPath?.match(/^\/([a-z]{2})(?:\/|$)/)?.[1];
  if (m) return m;
  // Israel-only tools and guides live outside the /il prefix.
  if (isHebrewRootPath(asPath || '') || asPath?.startsWith('/how-to-')) return 'il';
  return 'eu';
}

const GA_ID = process.env.NEXT_PUBLIC_GA4_ID || process.env.NEXT_PUBLIC_GA_ID;

export default function ShopliApp({ Component, pageProps }: AppProps) {
  const router = useRouter();

  // Revenue analytics: one delegated listener fires affiliate_click for every
  // AliExpress CTA (and telegram_click / whatsapp_click) on every page.
  useEffect(() => {
    landingContext(window);
    return installClickTracking();
  }, []);

  useEffect(() => installSamePageLinks(), []);

  // Every PostHog event (pageviews and recordings included) carries the page type and
  // where the visit came from, so funnels and replays can be split by both.
  useEffect(() => {
    try {
      const landing = landingContext(window);
      window.posthog?.register?.({
        page_type: pageType(window.location.pathname),
        traffic_source: landing.traffic_source,
        landing_page: landing.landing_page,
        ...(navigator.webdriver ? { is_automation: true } : {}),
      });
    } catch {
      /* analytics must never break the page */
    }
  }, [router.asPath]);

  // Keep the html lang/dir in sync after hydration and on client-side
  // navigations. Derive the region from the URL (not pageProps) so pages that
  // don't forward their region config can't silently flip /il back to LTR.
  useEffect(() => {
    if (router.pathname === '/404') return; // sets its own, from the visitor's region
    const q = router.query?.region;
    let code = Array.isArray(q) ? q[0] : q;
    if (!code) {
      const m = router.asPath?.match(/^\/([a-z]{2})(?:\/|$)/);
      code = m?.[1] || (isHebrewRootPath(router.asPath || '') ? 'il' : undefined);
    }
    // getRegion falls back to the EU (en/ltr) config for unknown/absent codes.
    const config = getRegion(code || 'eu');
    document.documentElement.dir = config.direction;
    document.documentElement.lang = config.lang;
  }, [router.pathname, router.asPath, router.query]);

  useEffect(() => revealCards(), [router.asPath]);
  useEffect(() => warmProductLinks(), [router.asPath]);

  const orgLd = organizationJsonLd();

  return (
    <>
      <Head>
        {/* Organization only. WebSite (with the SearchAction) is emitted by the
            region homepage, which is where Google reads it from — emitting a
            second, region-less copy here put two WebSite nodes on every page. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd).replace(/</g, '\\u003c') }}
        />
      </Head>
      <style jsx global>{`
        :root {
          --font-assistant: ${assistant.style.fontFamily};
          --font-display: ${display.style.fontFamily};
          --font-mono: ${mono.style.fontFamily};
        }
      `}</style>
      <RouteProgress />
      <WebMcp region={regionFromPath(router.asPath, router.query?.region)} />
      <Component {...pageProps} />
      {GA_ID && (
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="lazyOnload" />
      )}
      {/* Growth Radar analytics: first-party event tracking. gr.js self-loads
          the extended tracker; a separate gr-extended.js tag here raced with it
          and silently disabled capture on tryshopli.com (traffic cliff after
          2026-08-24), so only this one tag stays. */}
      <Script
        src="https://growthradar.app/gr.js"
        data-key="grw_aad97f8781412c1b33eb0f82b15275cf"
        data-storage={typeof window !== 'undefined' && window.__shopliNoStore ? 'none' : undefined}
        data-replay={typeof window !== 'undefined' && window.__shopliNoStore ? 'off' : undefined}
        strategy="lazyOnload"
      />
      {/* One footer for every page: FTC affiliate disclosure (legally required
          on a site where every outbound CTA is sponsored) plus the internal
          links that give the long-tail collection/guide pages a crawl path. */}
      <Footer currentRegion={regionFromPath(router.asPath, router.query?.region)} />
    </>
  );
}
