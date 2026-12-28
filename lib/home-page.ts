import type { RegionCode } from './regions';

const ASSISTANT = /chatgpt|openai|perplexity|copilot|gemini|claude|meta\.ai|grok|deepseek/i;

/** The assistant that sent this visit, or null. A page of ours is no assistant, though its address may still carry the tag it was opened with. */
export function assistantFrom(utmSource: string | null, referer: string | null, ourHost: string): string | null {
  let from = '';
  try {
    const url = new URL(referer ?? '');
    if (url.host === ourHost) return null;
    from = url.host;
  } catch {}
  const name = ASSISTANT.exec(`${utmSource ?? ''} ${from}`)?.[0].toLowerCase();
  return name === 'openai' ? 'chatgpt' : name ?? null;
}

/** Countries whose shoppers have a page of their own with their price and language. */
const HOME: Partial<Record<string, RegionCode>> = { FR: 'fr', DE: 'de', ES: 'es', IT: 'it', GB: 'uk' };

/** Marks a visit we moved, so its buy clicks can be set beside the ones we left where they landed. */
export const MOVED_TAG = 'home_page';

/**
 * The region whose page this shopper should see instead of `region`, or null to leave them where they landed.
 * Only products with an odd last digit are moved; the even ones stay as the comparison.
 */
export function homeRegion(country: string | null, region: string, productId: string): RegionCode | null {
  const home = HOME[country ?? ''];
  return home && home !== region && Number(productId.slice(-1)) % 2 === 1 ? home : null;
}
