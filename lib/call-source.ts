import { AsyncLocalStorage } from 'node:async_hooks';
import { assistantAgent, isBotUserAgent } from './out-link';
import { reportCrawlerStatus } from './crawler-status';

/** Every place in Shopli that can ask AliExpress for something. */
export const CALL_SOURCES = [
  'home', 'pdp', 'search', 'trending', 'trend', 'collection', 'compare', 'alternative', 'mood', 'gifts', 'winter',
  'deals', 'early', 'guide', 'blog', 'card', 'region', 'api', 'mcp', 'feed', 'slots', 'go', 'mall', 'watch', 'email', 'admin',
  'cron:affiliate-orders', 'cron:catalogue-neighbours', 'cron:catalogue-seeds', 'cron:google-trends', 'cron:hot-products', 'cron:next-picks',
  'cron:prewarm', 'cron:price-drop', 'cron:refresh-prices', 'cron:telegram-daily', 'cron:trend-articles', 'cron:trend-pages',
  'cron:trend-snapshot', 'cron:trend-sources', 'cron:trending-pages', 'cron:watched-snapshot',
  'other',
] as const;
export type CallSource = (typeof CALL_SOURCES)[number];
export interface CallOrigin { source: CallSource; bot: boolean }

const origin = new AsyncLocalStorage<CallOrigin>();
const UNTAGGED: CallOrigin = { source: 'other', bot: false };
export const callOrigin = (): CallOrigin => origin.getStore() ?? UNTAGGED;

/** Runs `work` with its AliExpress calls counted under `source`. The outermost label wins. */
export function withOrigin<T>(source: CallSource, bot: boolean, work: () => T): T {
  return origin.getStore() ? work() : origin.run({ source, bot }, work);
}

/** The label of a scheduled job, by the name it sweeps under. */
export function cronSource(name: string): CallSource {
  return CALL_SOURCES.find((s) => s === `cron:${name}`) ?? 'other';
}

/** A page's data function or an API handler whose AliExpress calls are counted under `source`. */
export function tagged<F extends (...args: any[]) => any>(source: CallSource, handler: F): F {
  return ((...args: Parameters<F>) => {
    const headers = (args[0]?.req ?? args[0])?.headers;
    const ua = headers?.['user-agent'];
    // Prewarm asks for our own pages over HTTP, so its calls are made inside those requests.
    const prewarm = /^ShopliPrewarm\//.test(ua ?? '');
    const ours = prewarm || (!!process.env.CRON_SECRET && headers?.authorization === `Bearer ${process.env.CRON_SECRET}`);
    const bot = !!headers && !ours && !assistantAgent(ua, headers['signature-agent']) && isBotUserAgent(ua);
    if (args[0]?.resolvedUrl && !ours) reportCrawlerStatus(args[0].req, args[0].res, args[0].resolvedUrl);
    return withOrigin(prewarm ? 'cron:prewarm' : source, bot, () => handler(...args));
  }) as F;
}
