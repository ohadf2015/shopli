import React from 'react';

type IconName = 'ruler' | 'battery' | 'plug' | 'volume' | 'volume-off' | 'layers' | 'thermometer' | 'wrench' | 'puzzle' | 'smile' | 'droplet' | 'wind' | 'palette' | 'scissors' | 'magnet' | 'thumbs-down' | 'trending-down' | 'users' | 'store' | 'search' | 'cart' | 'star' | 'truck' | 'shield' | 'globe' | 'chevron-down' | 'chevron-right' | 'chevron-left'
  | 'close' | 'menu' | 'arrow-right' | 'arrow-left' | 'telegram' | 'mail' | 'fire' | 'check' | 'tag' | 'clock' | 'discount'
  | 'tech' | 'electronics' | 'home' | 'sports' | 'fashion' | 'auto' | 'outdoor' | 'kids'
  | 'il-flag' | 'eu-flag' | 'us-flag' | 'uk-flag' | 'fr-flag' | 'de-flag' | 'es-flag' | 'it-flag' | 'ru-flag' | 'language'
  | 'mask' | 'run' | 'monitor' | 'bulb' | 'chef' | 'plane' | 'tent' | 'paw' | 'car' | 'lamp' | 'percent' | 'package' | 'heart' | 'thumbs-up' | 'flash' | 'sun' | 'moon' | 'grid' | 'list' | 'share' | 'external' | 'camera' | 'info' | 'trending-up';

const SVG = ({ sz = 20, children, viewBox = "0 0 24 24", ...attrs }: { sz?: number; viewBox?: string; children: React.ReactNode; [key: string]: any }) =>
  <svg width={sz} height={sz} viewBox={viewBox} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" {...attrs}>{children}</svg>;

/**
 * Flags are flat colour, never stroked in `currentColor`, and are rounded by the
 * SVG viewport rather than per-shape. The old icons rounded every stripe with its
 * own `rx`, which notched each band's inner corners instead of the flag's outline.
 */
const Flag = ({ sz, children }: { sz: number; children: React.ReactNode }) =>
  <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="none" aria-hidden="true"
    style={{ borderRadius: Math.max(2, sz / 7), display: 'block' }}>
    {children}
    {/* Every surface these sit on is white, so the white band of the French,
        Italian, Russian and US flags would otherwise bleed into the background
        and leave a flag with a hole in it. rx matches the CSS clip radius. */}
    <rect x="0.5" y="0.5" width="23" height="23" rx="3.43" fill="none" stroke="rgba(0,0,0,0.18)"/>
  </svg>;

// 12 stars on a circle — the actual EU device. The old icon drew two concentric
// rings and a crosshair, which read as a target, not a flag.
const EU_STARS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6 - Math.PI / 2;
  return <circle key={i} cx={12 + 7 * Math.cos(a)} cy={12 + 7 * Math.sin(a)} r="1.1" fill="#FFCC00"/>;
});

// 13 stripes, red on white, starting and ending red.
const STRIPE_H = 24 / 13;
const US_STRIPES = Array.from({ length: 7 }, (_, i) =>
  <rect key={i} y={i * 2 * STRIPE_H} width="24" height={STRIPE_H} fill="#b22234"/>);

// A 4x3 dot grid stands in for 50 stars; individual stars are sub-pixel at 20px.
const US_STARS = Array.from({ length: 12 }, (_, i) =>
  <circle key={i} cx={1.7 + (i % 4) * 2.1} cy={2.6 + Math.floor(i / 4) * 3.9} r="0.62" fill="#fff"/>);

const icons: Record<IconName, (p: { size?: number }) => React.ReactNode> = {
  search: ({ size = 20 }) => <SVG sz={size}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></SVG>,
  cart: ({ size = 20 }) => <SVG sz={size}><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></SVG>,
  star: ({ size = 16 }) => <SVG sz={size} fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></SVG>,
  truck: ({ size = 24 }) => <SVG sz={size} strokeWidth="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></SVG>,
  shield: ({ size = 24 }) => <SVG sz={size} strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></SVG>,
  globe: ({ size = 20 }) => <SVG sz={size} strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></SVG>,
  'chevron-down': ({ size = 16 }) => <SVG sz={size} strokeWidth="2"><polyline points="6 9 12 15 18 9"/></SVG>,
  'chevron-right': ({ size = 16 }) => <SVG sz={size} strokeWidth="2"><polyline points="9 18 15 12 9 6"/></SVG>,
  'chevron-left': ({ size = 16 }) => <SVG sz={size} strokeWidth="2"><polyline points="15 18 9 12 15 6"/></SVG>,
  close: ({ size = 20 }) => <SVG sz={size} strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></SVG>,
  menu: ({ size = 20 }) => <SVG sz={size} strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></SVG>,
  'arrow-right': ({ size = 20 }) => <SVG sz={size} strokeWidth="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></SVG>,
  'arrow-left': ({ size = 20 }) => <SVG sz={size} strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></SVG>,
  telegram: ({ size = 20 }) => <SVG sz={size} fill="currentColor" stroke="none" viewBox="0 0 24 24"><path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></SVG>,
  mail: ({ size = 20 }) => <SVG sz={size} strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,6 12,13 2,6"/></SVG>,
  fire: ({ size = 16 }) => <SVG sz={size} fill="currentColor" stroke="none"><path d="M13.394 0C13.394 0 8.745 5.158 8.745 9.4c0 2.194 1.204 4.204 2.847 5.295-.123-.456-.18-.93-.18-1.403 0-2.807 2.058-5.21 3.232-6.568-.39 2.457.082 4.453.804 5.902 1.496 3.004 3.07 4.585 3.07 7.074 0 2.357-1.826 4.3-4.256 4.3-.631 0-1.25-.14-1.814-.396.525.76 1.41 1.264 2.42 1.264 1.642 0 2.968-1.391 2.968-3.106 0-2.247-1.008-3.634-2.024-5.472-1.184-2.14-1.362-3.983-1.362-5.39 0-1.84.459-3.487.715-4.27-.955 1.273-2.44 3.472-2.44 5.58 0 .914.184 1.804.522 2.617-.337-.467-.534-1.06-.534-1.702 0-1.53.872-3.046 1.3-3.77-1.116.498-2.158 1.58-2.158 3.29 0 .773.208 1.5.572 2.123.077.13.16.255.247.374-1.077-.683-1.813-1.894-1.813-3.286 0-1.286.617-2.44 1.562-3.188C11.788 5.595 10.89 6.65 10.89 8c0 .79.24 1.523.65 2.126-.597-1.133-.2-2.63.406-3.615-.16 2.275-1.16 3.863-1.16 5.96 0 .234.01.466.028.696C8.665 11.97 7 13.906 7 16.54c0 .797.173 1.553.489 2.23-.475-.5-.79-1.22-.79-2.02 0-1.58.76-3 1.93-3.93-.22 1.48.17 2.66.83 3.67.42.64.82 1.33.82 2.19C10.28 20 8.52 20 6.96 18.86c.13.57.38 1.09.72 1.53 1.87 1.5 4.05 2.07 6.22 2.07 3.23 0 5.84-2.42 5.84-5.4 0-2.03-1.14-3.82-2.63-5.68-1.02-1.28-2.14-2.68-2.14-4.38 0-2.14 1.53-4.21 1.53-4.21s-1.44 1.17-1.9 2.18c-.3.66-.42 1.37-.34 2.05.12.94.64 1.85 1.06 2.68.48.95.85 1.89.85 2.98 0 1.24-.59 2.36-1.52 3.1.49-.35.87-.94.87-1.64 0-1.1-.5-2.12-.95-3.04-.56-1.13-1.07-2.27-1.07-3.73 0-1.78.74-3.37.74-3.37S11.394 4.91 11.394 1.256c0-.419.052-.838.13-1.256z"/></SVG>,
  check: ({ size = 16 }) => <SVG sz={size} strokeWidth="3"><polyline points="20 6 9 17 4 12"/></SVG>,
  tag: ({ size = 16 }) => <SVG sz={size} strokeWidth="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></SVG>,
  clock: ({ size = 16 }) => <SVG sz={size} strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></SVG>,
  discount: ({ size = 16 }) => <SVG sz={size} strokeWidth="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></SVG>,
  tech: ({ size = 24 }) => <SVG sz={size}><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></SVG>,
  electronics: ({ size = 24 }) => <SVG sz={size}><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></SVG>,
  home: ({ size = 24 }) => <SVG sz={size}><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></SVG>,
  sports: ({ size = 24 }) => <SVG sz={size}><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 000 20 14.5 14.5 0 000-20"/><line x1="2" y1="12" x2="22" y2="12"/></SVG>,
  fashion: ({ size = 24 }) => <SVG sz={size}><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></SVG>,
  auto: ({ size = 24 }) => <SVG sz={size}><path d="M5 17H4a2 2 0 01-2-2V9a2 2 0 012-2h1l2-3h10l2 3h1a2 2 0 012 2v6a2 2 0 01-2 2h-1"/><circle cx="7" cy="15" r="2"/><circle cx="17" cy="15" r="2"/><path d="M9 17h6"/></SVG>,
  outdoor: ({ size = 24 }) => <SVG sz={size}><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 00-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0020 4.77 5.07 5.07 0 0019.91 1S18.73.65 16 2.48a13.38 13.38 0 00-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 005 4.77a5.44 5.44 0 00-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 009 18.13V22"/></SVG>,
  kids: ({ size = 24 }) => <SVG sz={size}><path d="M12 2a5 5 0 015 5v2a5 5 0 01-10 0V7a5 5 0 015-5z"/><path d="M4 20v-1a4 4 0 014-4h8a4 4 0 014 4v1"/></SVG>,
  'il-flag': ({ size = 20 }) => <Flag sz={size}><rect width="24" height="24" fill="#fff"/><rect y="4" width="24" height="2.6" fill="#0038b8"/><rect y="17.4" width="24" height="2.6" fill="#0038b8"/><path d="M12 8.1 15.38 13.95 8.62 13.95Z" fill="none" stroke="#0038b8" strokeWidth="1.1"/><path d="M12 15.9 8.62 10.05 15.38 10.05Z" fill="none" stroke="#0038b8" strokeWidth="1.1"/></Flag>,
  'eu-flag': ({ size = 20 }) => <Flag sz={size}><rect width="24" height="24" fill="#003399"/>{EU_STARS}</Flag>,
  'us-flag': ({ size = 20 }) => <Flag sz={size}><rect width="24" height="24" fill="#fff"/>{US_STRIPES}<rect width="9.6" height="12.92" fill="#3c3b6e"/>{US_STARS}</Flag>,
  'uk-flag': ({ size = 20 }) => <Flag sz={size}>
    <rect width="24" height="24" fill="#012169"/>
    <path d="M0 0 24 24M24 0 0 24" stroke="#fff" strokeWidth="5"/>
    <path d="M0 0 24 24M24 0 0 24" stroke="#c8102e" strokeWidth="2.4"/>
    <path d="M12 0V24M0 12H24" stroke="#fff" strokeWidth="7.5"/>
    <path d="M12 0V24M0 12H24" stroke="#c8102e" strokeWidth="4.5"/>
  </Flag>,
  'fr-flag': ({ size = 20 }) => <Flag sz={size}><rect width="8" height="24" fill="#002395"/><rect x="8" width="8" height="24" fill="#fff"/><rect x="16" width="8" height="24" fill="#ED2939"/></Flag>,
  'de-flag': ({ size = 20 }) => <Flag sz={size}><rect width="24" height="8" fill="#000"/><rect y="8" width="24" height="8" fill="#DD0000"/><rect y="16" width="24" height="8" fill="#FFCE00"/></Flag>,
  'es-flag': ({ size = 20 }) => <Flag sz={size}><rect width="24" height="24" fill="#AA151B"/><rect y="6" width="24" height="12" fill="#F1BF00"/></Flag>,
  'it-flag': ({ size = 20 }) => <Flag sz={size}><rect width="8" height="24" fill="#009246"/><rect x="8" width="8" height="24" fill="#fff"/><rect x="16" width="8" height="24" fill="#CE2B37"/></Flag>,
  'ru-flag': ({ size = 20 }) => <Flag sz={size}><rect width="24" height="8" fill="#fff"/><rect y="8" width="24" height="8" fill="#0039A6"/><rect y="16" width="24" height="8" fill="#D52B1E"/></Flag>,
  language: ({ size = 20 }) => <SVG sz={size} strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></SVG>,

  // New collection icons
  mask: ({ size = 24 }) => <SVG sz={size}><path d="M12 2C7 2 3 6 3 11v2c0 5 4 9 9 9s9-4 9-9v-2c0-5-4-9-9-9z"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><path d="M12 16c-1.5 0-3-.5-4-1.5"/></SVG>,
  run: ({ size = 24 }) => <SVG sz={size}><circle cx="13" cy="5" r="2"/><path d="M10 21l3-8-3-3 4-4 3 4 4-3"/></SVG>,
  monitor: ({ size = 24 }) => <SVG sz={size}><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></SVG>,
  bulb: ({ size = 24 }) => <SVG sz={size}><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2C9.79 2 8 3.79 8 6c0 1.9 1.28 3.08 2 4 1 1.28 1 2 1 3v2h2v-2c0-1 .28-1.72 1-3 .72-.92 2-2.1 2-4 0-2.21-1.79-4-4-4z"/></SVG>,
  chef: ({ size = 24 }) => <SVG sz={size}><path d="M6 13.87A4 4 0 017.53 7c.91-1.1 2.35-1.71 3.97-1.71 1.66 0 3.13.64 4.05 1.78a4 4 0 011.45 6.76"/><path d="M12 22v-8"/><path d="M12 14l-6-4"/><path d="M12 14l6-4"/></SVG>,
  plane: ({ size = 24 }) => <SVG sz={size}><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></SVG>,
  tent: ({ size = 24 }) => <SVG sz={size}><polygon points="2 22 12 6 22 22"/><line x1="8" y1="22" x2="16" y2="22"/><polyline points="12 6 14 12 10 16"/></SVG>,
  paw: ({ size = 24 }) => <SVG sz={size}><circle cx="11" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="5" cy="12" r="3"/><circle cx="19" cy="12" r="3"/><ellipse cx="12" cy="18" rx="5" ry="3"/></SVG>,
  car: ({ size = 24 }) => <SVG sz={size}><path d="M5 17H4a2 2 0 01-2-2V9a2 2 0 012-2h1l2-3h10l2 3h1a2 2 0 012 2v6a2 2 0 01-2 2h-1"/><circle cx="7" cy="15" r="2"/><circle cx="17" cy="15" r="2"/><path d="M9 17h6"/></SVG>,
  lamp: ({ size = 24 }) => <SVG sz={size}><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2C9.79 2 8 3.79 8 6c0 1.9 1.28 3.08 2 4 1 1.28 1 2 1 3v2h2v-2c0-1 .28-1.72 1-3 .72-.92 2-2.1 2-4 0-2.21-1.79-4-4-4z"/></SVG>,
  percent: ({ size = 16 }) => <SVG sz={size}><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></SVG>,
  package: ({ size = 20 }) => <SVG sz={size}><path d="M16.5 9.4l-9-5.19M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/></SVG>,
  heart: ({ size = 20 }) => <SVG sz={size}><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></SVG>,
  'thumbs-up': ({ size = 20 }) => <SVG sz={size}><path d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14zM7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"/></SVG>,
  flash: ({ size = 20 }) => <SVG sz={size}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></SVG>,
  sun: ({ size = 20 }) => <SVG sz={size}><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></SVG>,
  moon: ({ size = 20 }) => <SVG sz={size}><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></SVG>,
  grid: ({ size = 20 }) => <SVG sz={size}><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></SVG>,
  list: ({ size = 20 }) => <SVG sz={size}><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></SVG>,
  share: ({ size = 20 }) => <SVG sz={size}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></SVG>,
  external: ({ size = 16 }) => <SVG sz={size} strokeWidth="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></SVG>,
  camera: ({ size = 20 }) => <SVG sz={size}><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></SVG>,
  info: ({ size = 20 }) => <SVG sz={size}><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></SVG>,
  ruler: ({ size = 20 }) => <SVG sz={size}><path d="M15.5 2.5l6 6a1.4 1.4 0 010 2L10.5 21.5a1.4 1.4 0 01-2 0l-6-6a1.4 1.4 0 010-2L13.5 2.5a1.4 1.4 0 012 0z"/><path d="M6 10l2.5 2.5M9 7l1.8 1.8M12 4l2.5 2.5M3.5 13l1.5 1.5"/></SVG>,
  battery: ({ size = 20 }) => <SVG sz={size}><rect x="2" y="7" width="17" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/><line x1="6" y1="10.5" x2="6" y2="13.5"/><line x1="10" y1="10.5" x2="10" y2="13.5"/></SVG>,
  plug: ({ size = 20 }) => <SVG sz={size}><path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 01-12 0zM12 17v5"/></SVG>,
  volume: ({ size = 20 }) => <SVG sz={size}><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 010 7M18.8 5.2a9.6 9.6 0 010 13.6"/></SVG>,
  'volume-off': ({ size = 20 }) => <SVG sz={size}><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></SVG>,
  layers: ({ size = 20 }) => <SVG sz={size}><path d="M12 2L2 7l10 5 10-5z"/><path d="M2 12l10 5 10-5M2 17l10 5 10-5"/></SVG>,
  thermometer: ({ size = 20 }) => <SVG sz={size}><path d="M14 14.8V4a2.5 2.5 0 00-5 0v10.8a4.5 4.5 0 105 0z"/><line x1="11.5" y1="9" x2="11.5" y2="17"/></SVG>,
  wrench: ({ size = 20 }) => <SVG sz={size}><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.8-3.8a6 6 0 01-8 8l-6.9 6.9a2.1 2.1 0 01-3-3l6.9-6.9a6 6 0 018-8z"/></SVG>,
  puzzle: ({ size = 20 }) => <SVG sz={size}><path d="M4 7h4.2a2.3 2.3 0 114.6 0H17v4.2a2.3 2.3 0 110 4.6V20H4v-4.2a2.3 2.3 0 100-4.6z"/></SVG>,
  smile: ({ size = 20 }) => <SVG sz={size}><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></SVG>,
  droplet: ({ size = 20 }) => <SVG sz={size}><path d="M12 2.7l5.7 5.7a8 8 0 11-11.4 0z"/></SVG>,
  wind: ({ size = 20 }) => <SVG sz={size}><path d="M9.6 4.6A2 2 0 1111 8H2M12.6 19.4A2 2 0 1014 16H2M17.7 7.7A2.5 2.5 0 1119.5 12H2"/></SVG>,
  palette: ({ size = 20 }) => <SVG sz={size}><path d="M12 2a10 10 0 000 20c1.1 0 1.8-.9 1.8-1.9 0-.5-.2-.9-.5-1.2a1.7 1.7 0 011.3-2.9H17a5 5 0 005-5C22 6 17.5 2 12 2z"/><path d="M7 12h.01M9 7.5h.01M14.5 7h.01M18 10.5h.01"/></SVG>,
  scissors: ({ size = 20 }) => <SVG sz={size}><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/></SVG>,
  magnet: ({ size = 20 }) => <SVG sz={size}><path d="M4 3h5v9a3 3 0 006 0V3h5v9a8 8 0 01-16 0zM4 8h5M15 8h5"/></SVG>,
  'thumbs-down': ({ size = 20 }) => <SVG sz={size}><path d="M10 15v4a3 3 0 003 3l4-9V2H5.7a2 2 0 00-2 1.7l-1.4 9a2 2 0 002 2.3zM17 2h2.7A2.3 2.3 0 0122 4v7a2.3 2.3 0 01-2.3 2H17"/></SVG>,
  'trending-down': ({ size = 20 }) => <SVG sz={size}><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></SVG>,
  users: ({ size = 20 }) => <SVG sz={size}><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8"/></SVG>,
  store: ({ size = 20 }) => <SVG sz={size}><path d="M3 9l1.5-6h15L21 9a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0zM5 12v9h14v-9M10 21v-5h4v5"/></SVG>,
  'trending-up': ({ size = 20 }) => <SVG sz={size}><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></SVG>,
};

export type { IconName };
export default function Icon({ name, size, className, rtl }: { name: IconName; size?: number; className?: string; rtl?: boolean }) {
  const icon = icons[name];
  if (!icon) return null;
  // The lucide external-link points up-right; in Hebrew it must point up-left,
  // or it reads as a typo the same way a text arrow next to a Hebrew CTA did.
  const flip = Boolean(rtl && name === 'external');
  return (
    <span
      className={className}
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        transform: flip ? 'scaleX(-1)' : undefined,
      }}
    >
      {icon({ size })}
    </span>
  );
}
export { icons };