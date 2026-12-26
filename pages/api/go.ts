import type { NextApiRequest, NextApiResponse } from 'next';
import { goTarget, goProductId, goOfferId, isBotUserAgent, isTrackedExit, aliexpressItemId, assistantAgent } from '../../lib/out-link';
import { isStoreId } from '../../lib/stores';
import { storeOfferLink } from '../../lib/store-offers';
import { generatePromotionLinks, ensureAffiliateTracking, canIssuePromotionLinks, localListingId } from '../../lib/aliexpress';
import { countsAsOffsiteClick, fromOurPage, recordOffsiteClick, requestSignals } from '../../lib/offsite-click';
import { countryCode, parseClick, recordClick } from '../../lib/click-log';
import { tagged } from '../../lib/call-source';
import { isValidRegion } from '../../lib/regions';
import { markWanted } from '../../lib/wanted-prices';
import { markLink } from '../../lib/click-id';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const ua = req.headers['user-agent'];
  // An assistant buying for a person is a shopper; crawlers are not.
  const agent = assistantAgent(ua, req.headers['signature-agent']);

  // Another store's offer: its tracked link comes from that store's feed, never from the request.
  if (req.query.store !== undefined) {
    const store = req.query.store;
    const offerId = goOfferId(req.query.oid);
    const region = typeof req.query.region === 'string' && /^[a-z]{2}$/.test(req.query.region) ? req.query.region : '';
    if (!isStoreId(store) || !offerId || !region) return res.status(400).send('Bad link');
    if (!agent && isBotUserAgent(ua)) return res.status(403).send('Not for crawlers');
    const link = await storeOfferLink(store, region, offerId);
    if (!link) return res.redirect(302, `/${region}`);
    return res.redirect(302, link);
  }

  const asked = goProductId(req.query.id);
  const id = asked && typeof req.query.region === 'string' ? localListingId(asked, req.query.region) : asked;
  const target = id ? null : goTarget(req.query.u);
  if (!id && !target) return res.status(400).send('Bad link');
  if (!agent && isBotUserAgent(ua)) return res.status(403).send('Not for crawlers');

  // Clicks on our own pages are recorded by the page script; this catches links shared elsewhere.
  if (!fromOurPage(req.headers)) {
    let refHost: string | null = null;
    try {
      refHost = req.headers.referer ? new URL(req.headers.referer).host : null;
    } catch {}
    const src = typeof req.query.src === 'string' && /^[a-z]{2,20}$/.test(req.query.src) ? req.query.src : null;
    // Scripts and link checkers that send a browser user agent still get the
    // redirect, but they are not shoppers, so they are not counted as clicks.
    if (!countsAsOffsiteClick(req.headers, { agent, src, ua, pageOnlyLink: !!target && !goProductId(req.query.pid) })) {
      console.info('[go] not counted', JSON.stringify({ link: target ? 'u' : 'id', src, mode: req.headers['sec-fetch-mode'] ?? null, user: req.headers['sec-fetch-user'] ?? null, country: req.headers['x-vercel-ip-country'] ?? null, ua: String(ua ?? '').slice(0, 160) }));
      return redirectOut(res, id, target, req.query, asked);
    }
    const region = typeof req.query.region === 'string' && /^[a-z]{2}$/.test(req.query.region) ? req.query.region : undefined;
    const productId = asked || goProductId(req.query.pid) || undefined;
    const via = (agent && (!src || src === 'agent') ? agent : src) || refHost || 'direct';
    const stored = parseClick({ product_id: productId, placement: `offsite_${via}` }, ua, req.headers['x-vercel-ip-country'], !!agent);
    await Promise.all([
      recordOffsiteClick({ via, productId, region, country: countryCode(req.headers['x-vercel-ip-country']) || undefined, linkHost: target ? new URL(target).hostname : 's.click.aliexpress.com', signals: requestSignals(req.headers, ua) }, ua as string),
      stored && recordClick(stored),
    ]);
  }

  if (asked && isValidRegion(String(req.query.region))) markWanted(String(req.query.region), asked, 'click');
  return redirectOut(res, id, target, req.query, asked);
}

/** Sends the visitor on to AliExpress through a tracked link. */
async function redirectOut(res: NextApiResponse, id: string | null, target: string | null, query: NextApiRequest['query'], asked: string | null) {
  if (target && isTrackedExit(target)) return res.redirect(302, markLink(target, goProductId(query.pid), query.region));
  // Anything else is an item without a promotion link (an old shared link, an
  // agent buy link, a saved item): use the one we hold or ask for one now, so the visit is credited.
  // Only when the API gives none does the shopper go to the item page itself.
  const itemId = id || aliexpressItemId(target);
  if (!itemId) return res.redirect(302, target as string);
  const links = await generatePromotionLinks([itemId]).catch(() => new Map<string, string>());
  const link = links.get(itemId);
  if (link) return res.redirect(302, markLink(link, asked || itemId, query.region));
  // The 3D mall lists only products that have a link, so here one was lost since: its page on Shopli has other ways to buy.
  if (query.src === 'mall' && isValidRegion(String(query.region))) return res.redirect(302, `/${query.region}/product/${asked || itemId}`);
  // The shopper still gets the product, but this visit earns nothing: say so
  // loudly instead of dressing the item URL up as a tracked one.
  console.error('untracked exit', JSON.stringify({ itemId, configured: canIssuePromotionLinks() }));
  res.setHeader('X-Shopli-Exit', 'untracked');
  res.redirect(302, ensureAffiliateTracking(target || '', itemId));
}

export default tagged('go', handler);
