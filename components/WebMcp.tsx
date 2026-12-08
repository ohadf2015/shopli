import { useEffect } from 'react';

/**
 * Registers Shopli's in-page tools with the browser's WebMCP API when the browser
 * offers one, so an agent driving the tab can call them instead of clicking. It is
 * not a replacement for the MCP server at /mcp, which headless agents use.
 * Feature-detected: browsers without WebMCP skip this entirely.
 *
 * The page's form tools (search_site, search_aliexpress_deals, get_deal_alerts) are
 * declared in HTML; these two read the same endpoints the MCP server wraps, and both
 * return the affiliate buyUrl.
 */

type ModelContext = {
  registerTool?: (tool: unknown, options?: { signal?: AbortSignal }) => unknown;
};

const REGION_ENUM = ['il', 'eu', 'us', 'uk', 'fr', 'de', 'it', 'es', 'ru'];

async function asText(path: string) {
  const res = await fetch(path, { headers: { Accept: 'application/json' } });
  return { content: [{ type: 'text', text: await res.text() }] };
}

export default function WebMcp({ region }: { region?: string }) {
  useEffect(() => {
    const ctx: ModelContext | undefined = (document as any).modelContext ?? (navigator as any).modelContext;
    if (!ctx || typeof ctx.registerTool !== 'function') return;
    const controller = new AbortController();
    const defaultRegion = region && REGION_ENUM.includes(region) ? region : 'us';
    const regionProp = { type: 'string', enum: REGION_ENUM, description: 'Shopping region; sets currency and shipping destination.' };
    try {
      ctx.registerTool(
        {
          name: 'check_aliexpress_price',
          description: 'Is this AliExpress price a real deal? Compares today\'s price with the prices Shopli recorded on previous days. Returns a verdict and a buyUrl to buy through.',
          inputSchema: {
            type: 'object',
            properties: { product: { type: 'string', description: 'AliExpress product URL, share link or numeric item id.' }, region: regionProp },
            required: ['product'],
          },
          annotations: { readOnlyHint: true },
          execute: (args: { product: string; region?: string }) =>
            asText(`/api/products/price-check?product=${encodeURIComponent(args.product)}&region=${encodeURIComponent(args.region || defaultRegion)}`),
        },
        { signal: controller.signal }
      );
      ctx.registerTool(
        {
          name: 'get_price_drops',
          description: 'Today\'s real AliExpress price drops: products at least 10% under their own usual price. Each has a buyUrl.',
          inputSchema: {
            type: 'object',
            properties: {
              region: regionProp,
              reason: { type: 'string', enum: ['price_drop', 'surging', 'bestseller'] },
              limit: { type: 'integer', minimum: 1, maximum: 20 },
            },
          },
          annotations: { readOnlyHint: true },
          execute: (args: { region?: string; reason?: string; limit?: number }) =>
            asText(
              `/api/products/picks?region=${encodeURIComponent(args.region || defaultRegion)}&reason=${encodeURIComponent(args.reason || 'price_drop')}&limit=${Math.min(Math.max(Number(args.limit) || 10, 1), 20)}`
            ),
        },
        { signal: controller.signal }
      );
    } catch {
      // A browser whose WebMCP differs from this shape simply keeps the HTML tools.
    }
    return () => controller.abort();
  }, [region]);
  return null;
}
