/**
 * The soft colour behind a product photo (the shop-window tile). Picked from
 * the product id so a product keeps its colour on every page and neighbours
 * in a grid rarely match.
 */
export const TILES = ['butter', 'lilac', 'sky', 'sage', 'peach'] as const;
export type Tile = (typeof TILES)[number];

export function tileFor(id: string | number | undefined | null): Tile {
  const s = String(id ?? '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return TILES[h % TILES.length];
}

/** CSS colour for a tile, read from the variables in styles/globals.css. */
export function tileBg(id: string | number | undefined | null): string {
  return `var(--tile-${tileFor(id)})`;
}
