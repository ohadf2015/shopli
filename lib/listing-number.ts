/** AliExpress lists one product under two numbers, one for the US site and one for everywhere else, always this far apart. */
const US_LISTING_OFFSET = 2 ** 51;

/** The number a product is sold under in a region; asked for by its US number, AliExpress finds nothing outside the US. */
export function localListingId(id: string, region: string): string {
  const n = Number(id);
  return region !== 'us' && Number.isSafeInteger(n) && n > US_LISTING_OFFSET + 1e15 ? String(n - US_LISTING_OFFSET) : id;
}

/** The other number the same product is listed under. */
export function otherListingId(id: string): string | null {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1e15) return null;
  return String(n > US_LISTING_OFFSET + 1e15 ? n - US_LISTING_OFFSET : n + US_LISTING_OFFSET);
}

/** Of a listing's two numbers, the one its region sells it under: the US number in the US, the other everywhere else. */
export function ownListingId(id: string, region: string): string {
  if (region !== 'us') return localListingId(id, region);
  const n = Number(id);
  return Number.isSafeInteger(n) && n >= 1e15 && n < US_LISTING_OFFSET ? String(n + US_LISTING_OFFSET) : id;
}
