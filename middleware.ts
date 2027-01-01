import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { stripTrackingParams } from './lib/tracking-params';
import { stripTrailingStars } from './lib/clean-path';
import { consentTiming } from './lib/consent';
import { isCrawler, isPrefetch, reportCrawler } from './lib/crawler-report';
import { MOVED_TAG, assistantFrom, homeRegion } from './lib/home-page';
import { SITE_URL } from './lib/seo';
import { localListingId } from './lib/listing-number';

const PRODUCT_PAGE = /^\/([a-z]{2})\/product\/(\d{10,20})$/;
/** Our own address for calls that carry the secret; the request's host is not proof of one. */
const ownOrigin = (req: NextRequest) => (process.env.VERCEL_ENV === 'production' ? SITE_URL : req.nextUrl.origin);
/** The longest a visitor waits to learn whether their own country's page exists. */
const HELD_LIMIT_MS = 600;

export async function middleware(req: NextRequest, ev: NextFetchEvent) {
  // Analytics is proxied to another company, which has no use for the owner's sign-in.
  if (req.nextUrl.pathname.startsWith('/ingest/')) {
    const headers = new Headers(req.headers);
    headers.delete('cookie');
    return NextResponse.next({ request: { headers } });
  }
  const res = await route(req, ev);
  res.headers.append('Server-Timing', consentTiming(req.headers.get('x-vercel-ip-country')));
  return res;
}

/** The visitor's own country's page for this product, when we hold it. Any doubt leaves them where they landed. */
async function homePage(req: NextRequest, region: string, id: string, secret: string): Promise<URL | null> {
  const home = homeRegion(req.headers.get('x-vercel-ip-country'), region, id);
  if (!home) return null;
  const localId = localListingId(id, home);
  const ask = new URL('/api/products/held', ownOrigin(req));
  ask.searchParams.set('region', home);
  ask.searchParams.set('id', localId);
  const held = await fetch(ask, { headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(HELD_LIMIT_MS) })
    .then(async (r) => r.ok && (await r.json()).held === true)
    .catch(() => false);
  if (!held) return null;
  const to = req.nextUrl.clone();
  to.pathname = `/${home}/product/${localId}`;
  to.searchParams.set('utm_content', MOVED_TAG);
  return to;
}

async function route(req: NextRequest, ev: NextFetchEvent): Promise<NextResponse> {
  const unstarred = stripTrailingStars(req.nextUrl.pathname);
  if (unstarred) {
    const to = req.nextUrl.clone();
    to.pathname = unstarred;
    return NextResponse.redirect(to, 301);
  }
  const header = (name: string) => req.headers.get(name);
  if (isCrawler(header('user-agent'))) {
    if (!isPrefetch(header)) ev.waitUntil(reportCrawler(header, req.nextUrl.pathname));
    return NextResponse.next();
  }

  const product = PRODUCT_PAGE.exec(req.nextUrl.pathname);
  const secret = process.env.CRON_SECRET;
  const assistant = header('x-nextjs-data') ? null : assistantFrom(req.nextUrl.searchParams.get('utm_source'), header('referer'), req.nextUrl.host);
  if (product && secret && assistant) {
    const home = await homePage(req, product[1], product[2], secret);
    // The page they are sent to records the arrival.
    if (home) return NextResponse.redirect(home, { status: 307, headers: { 'Cache-Control': 'private, no-store' } });
    const url = new URL('/api/products/watch', ownOrigin(req));
    url.searchParams.set('region', product[1]);
    url.searchParams.set('id', product[2]);
    url.searchParams.set('src', assistant);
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
  matcher: [
    '/((?!_next/|api/|ingest/|favicon|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|css|js|woff2?)$).*)',
    { source: '/ingest/:path*', has: [{ type: 'header', key: 'cookie', value: '.*__Host-shopli_admin.*' }] },
  ],
};
