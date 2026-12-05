/** Hebrew stays at its original root URL; every other region lives under its prefix. */
export const popcornPath = (region: string, sub: '' | '/ideas' = '') => `${region === 'il' ? '' : `/${region}`}/popcorn-pens${sub}`;
