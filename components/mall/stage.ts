/** Wide screens put the product sheet beside the picture, tall ones under it. */
export const SIDE = 420;
/** How much of a tall screen shows the picture. */
export const PICTURE = 0.42;
export const isWide = (w: number, h: number) => w > h && w > 640;

/** The part of the screen where the product you hold and its photos show. */
export const stage = (w: number, h: number) =>
  isWide(w, h) ? { x: 0, y: 0, w: w - Math.min(SIDE, w * 0.5), h } : { x: 0, y: 0, w, h: h * PICTURE };
