import Document, { Html, Head, Main, NextScript, DocumentContext, DocumentInitialProps } from 'next/document';
import { getRegion, isHebrewRootPath } from '../lib/regions';
import { FIRST_FONTS } from '../lib/fonts';
import { isAdminPath } from '../lib/admin-path';
import { PINTEREST_VERIFY } from '../lib/seo';
import { CONSENT_DEFAULT_SCRIPT, NO_STORE_SCRIPT } from '../lib/consent';

interface ShopliDocumentProps extends DocumentInitialProps {
  lang: string;
  dir: string;
  /** Admin pages load no analytics. */
  admin: boolean;
}

export default class ShopliDocument extends Document<ShopliDocumentProps> {
  static async getInitialProps(ctx: DocumentContext): Promise<ShopliDocumentProps> {
    const initialProps = await Document.getInitialProps(ctx);

    // Determine region from the URL so the initial HTML has the correct lang/dir.
    const { query, asPath, req } = ctx;
    let regionCode = (query?.region as string) || '';
    if (!regionCode && asPath) {
      const match = asPath.match(/^\/([a-z]{2})(?:\/|$)/);
      regionCode = match?.[1] || '';
    }
    if (!regionCode && isHebrewRootPath(asPath || '')) regionCode = 'il';
    if (!regionCode && req?.headers?.host) {
      // Fallback: no region prefix means default to English/Europe
      regionCode = 'eu';
    }

    const config = getRegion(regionCode);
    const lang = config?.lang || 'en';
    const dir = config?.direction || 'ltr';

    return { ...initialProps, lang, dir, admin: isAdminPath(ctx.pathname) };
  }

  render() {
    const { lang, dir, admin } = this.props;
    const gaId = process.env.NEXT_PUBLIC_GA4_ID || process.env.NEXT_PUBLIC_GA_ID;

    return (
      <Html lang={lang} dir={dir}>
        <Head>
          {/* Google Search Console verification */}
          <meta
            name="google-site-verification"
            content="ZuLzbvi5lsxoWY0XMCM5UfKF7dEgVvkTgN3_xFlVd8E"
          />

          {PINTEREST_VERIFY && <meta name="p:domain_verify" content={PINTEREST_VERIFY} />}

          {/* Performance: preconnect to external origins.
              Fonts are our own files (styles/fonts.css), so there is no font host to warm up. */}
          {FIRST_FONTS.map((href) => (
            <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />
          ))}
          {/* Every product photo is served from here — this is the LCP origin.
              (It used to preconnect ae01.alicdn.com, which the site never hits.) */}
          <link rel="preconnect" href="https://ae-pic-a1.aliexpress-media.com" />
          <link rel="dns-prefetch" href="https://api-sg.aliexpress.com" />
          <link rel="dns-prefetch" href="https://www.aliexpress.com" />

          {/* For agents: the AI Catalog lists the MCP server card, the OpenAPI contract and llms.txt. */}
          <link rel="ai-catalog" href="/.well-known/ai-catalog.json" type="application/json" />
          <link rel="describedby" href="/llms.txt" type="text/markdown" title="llms.txt" />
          <link rel="service-desc" href="/openapi.json" type="application/openapi+json" title="Shopli API (OpenAPI)" />

          {/* Prefetch, not prerender: a prerendered page would run analytics for visits that never happen. */}
          <script
            type="speculationrules"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                prefetch: [{ where: { href_matches: '/*/product/*' }, eagerness: 'conservative' }],
              }),
            }}
          />

          {/* A browser rejects these when it skips the page fade (viewport resized, a second tap mid-fade), and nothing
              else awaits them. pagereveal is the page arriving, pageswap the page leaving: Safari rejects on both. */}
          <script
            dangerouslySetInnerHTML={{
              __html: `['pagereveal','pageswap'].forEach(function(n){addEventListener(n,function(e){var v=e.viewTransition;v&&[v.ready,v.finished,v.updateCallbackDone].forEach(function(p){p&&p.catch(function(){})})})});`,
            }}
          />

          <script dangerouslySetInnerHTML={{ __html: NO_STORE_SCRIPT }} />

          {!admin && (
            <>
          {/* PostHog analytics (EU project 151059, shared across products, split by $host).
              The stub queues events at once; array.js (and the recorder it pulls in) loads when the
              browser is idle after the page has loaded, so it never competes with the first paint. */}
          <script
            dangerouslySetInnerHTML={{
              __html: `!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]);t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",r=function(){var f=t.getElementsByTagName("script")[0];f.parentNode.insertBefore(p,f)},r.i=function(){window.requestIdleCallback?requestIdleCallback(r,{timeout:4e3}):setTimeout(r,2e3)},"complete"===t.readyState?r.i():window.addEventListener("load",r.i);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group identify setPersonProperties resetPersonProperties".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
(function(){try{if(!/(^|; )ph_phc_m3X2YeaZ89r7m8yQYXfc6afyrygXmJG7TegJco5H9skD_posthog=/.test(document.cookie)&&window.crypto&&crypto.randomUUID){window.__shopliVid=crypto.randomUUID();}if(!window.gr){var g=null;try{g=localStorage.getItem('gr_did')}catch(e){}g=g||window.__shopliVid||(window.crypto&&crypto.randomUUID&&crypto.randomUUID());if(g)window.gr={distinctId:function(){return g}};}}catch(e){}})();
posthog.init("phc_m3X2YeaZ89r7m8yQYXfc6afyrygXmJG7TegJco5H9skD",{api_host:"/ingest",persistence:window.__shopliNoStore?"memory":"localStorage+cookie",disable_conversations:!!window.__shopliNoStore,disable_session_recording:!!window.__shopliNoStore,bootstrap:window.__shopliVid?{distinctID:window.__shopliVid}:undefined,ui_host:"https://eu.posthog.com",person_profiles:"identified_only",disable_surveys:true,session_recording:{maskAllInputs:true,maskTextSelector:"[data-ph-mask],.rr-mask"}});`,
            }}
          />

          {/* Google Analytics */}
          {gaId && (
            <>
              <script
                dangerouslySetInnerHTML={{
                  __html: `
                    window.dataLayer = window.dataLayer || [];
                    function gtag(){dataLayer.push(arguments);}
                    ${CONSENT_DEFAULT_SCRIPT}
                    gtag('js', new Date());
                    gtag('config', '${gaId}', {
                      page_path: window.location.pathname,
                    });
                  `,
                }}
              />
            </>
          )}
            </>
          )}
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}
