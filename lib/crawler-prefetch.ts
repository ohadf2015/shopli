import { isBotUserAgent } from './out-link';

interface PrefetchRouter { ready(cb: () => void): void; router: { prefetch: (...args: any[]) => Promise<void> } | null }

/** A crawler that renders pages never clicks a link, so loading every linked page for it only spends its visit. */
export function skipPrefetchForCrawlers(singleton: PrefetchRouter, userAgent: string): void {
  if (!isBotUserAgent(userAgent)) return;
  singleton.ready(() => { if (singleton.router) singleton.router.prefetch = async () => {}; });
}
