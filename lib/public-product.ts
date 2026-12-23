import { railBuyHref } from './out-link';

/**
 * The only shape in which a product leaves the server: no commission, and our
 * own redirect in place of the tracked AliExpress link. Also run on listings
 * read back from storage, which older versions saved with both.
 */
export function toPublicProduct<T extends { id: string }>(product: T, region: string): T & { affiliateLink: string } {
  const { commissionRate: _unused, ...rest } = product as T & { commissionRate?: unknown };
  return { ...(rest as unknown as T), affiliateLink: railBuyHref(product.id, region) };
}
