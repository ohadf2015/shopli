import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { stripTrackingParams } from './lib/tracking-params';
import { stripTrailingStars } from './lib/clean-path';
import { consentTiming } from './lib/consent';

const GROWTH_RADAR_KEY = 'grw_aad97f8781412c1b33eb0f82b15275cf';
// Broad on purpose: Growth Radar keeps only known crawlers and agents.
const CRAWLER = /bot|crawl|spider|fetch|user\/|agent|claude|indexer|notebooklm/i;
const ASSISTANT = /chatgpt|openai|perplexity|copilot|gemini|claude|meta\.ai|grok|deepseek/i;
const PRODUCT_PAGE = /^\/([a-z]{2})\/product\/(\d{10,20})$/;

export function middleware(req: NextRequest, ev: NextFetchEvent) {
  const res = route(req, ev);
  res.headers.append('Server-Timing', consentTiming(req.headers.get('x-vercel-ip-country')));
  return res;
}

function route(req: NextRequest, ev: NextFetchEvent): NextResponse {
  const unstarred = stripTrailingStars(req.nextUrl.pathname);
  if (unstarred) {
    const to = req.nextUrl.clone();
    to.pathname = unstarred;
    return NextResponse.redirect(to, 301);
  }
  const ua = req.headers.get('user-agent') ?? '';
  if (CRAWLER.test(ua)) {
    ev.waitUntil(
      fetch('https://growthradar.app/api/bot-hit', {
        method: 'POST',
        body: JSON.stringify({
          key: GROWTH_RADAR_KEY,
          path: req.nextUrl.pathname,
          ua,
          ip: req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0],
          host: req.headers.get('host'),
          signature: req.headers.get('signature'),
          signature_input: req.headers.get('signature-input'),
          signature_agent: req.headers.get('signature-agent'),
        }),
        signal: AbortSignal.timeout(3000),
      }).catch(() => {})
    );
    return NextResponse.next();
  }

  const product = PRODUCT_PAGE.exec(req.nextUrl.pathname);
  const secret = process.env.CRON_SECRET;
  const source = `${req.nextUrl.searchParams.get('utm_source') ?? ''} ${req.headers.get('referer') ?? ''}`;
  const assistant = ASSISTANT.exec(source)?.[0].toLowerCase();
  if (product && secret && assistant) {
    const url = new URL('/api/products/watch', req.nextUrl.origin);
    url.searchParams.set('region', product[1]);
    url.searchParams.set('id', product[2]);
    url.searchParams.set('src', assistant === 'openai' ? 'chatgpt' : assistant);
    ev.waitUntil(
      fetch(url, { method: 'POST', headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(10_000) }).catch(() => {})
    );
  }
  // A tagged link (?utm_source=chatgpt.com) would otherwise miss the page cache on every visit.
  // The root redirects to a region, so it needs the tags to pass them on.
  const bare = req.nextUrl.clone();
  return bare.pathname !== '/' && stripTrackingParams(bare) ? NextResponse.rewrite(bare) : NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/|api/|ingest/|favicon|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|css|js|woff2?)$).*)'],
};
