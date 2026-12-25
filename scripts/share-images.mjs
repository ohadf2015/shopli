#!/usr/bin/env node
/**
 * Draws the default share image of every page language into public/ from the words in lib/share-image.ts.
 * Needs rsvg-convert and macOS fonts (Helvetica Neue, Arial). Reads the compiled output of `npm test`:
 *   npm test && node scripts/share-images.mjs
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { SHARE_COPY, SHARE_SIZE, shareImageFile } = require('../.test-build/lib/share-image.js');
const { width: W, height: H } = SHARE_SIZE;
const EDGE = 72;

function svg(lang, { headline, line }) {
  const rtl = lang === 'he';
  const x = rtl ? W - EDGE : EDGE;
  const font = rtl ? 'Arial' : 'Helvetica Neue, Arial';
  const words = (y, size, fill, text, more = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${rtl ? 'direction="rtl"' : ''} ${more}>${text}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${font}">
  <rect width="${W}" height="${H}" fill="#FBF7F0"/>
  <rect y="${H - 14}" width="${W}" height="14" fill="#F97316"/>
  <g transform="translate(${rtl ? W - EDGE - 96 : EDGE} 64)">
    <rect width="96" height="96" rx="21" fill="#F97316"/>
    <g transform="translate(48 48) scale(0.5) translate(-90 -87)">
      <path d="M50 67h80l-11 68H61L50 67z" fill="white" opacity="0.92"/>
      <path d="M62 67c0-17 9-28 28-28s28 11 28 28" stroke="white" stroke-width="10" fill="none"/>
      <circle cx="90" cy="96" r="18" fill="#F97316"/>
    </g>
    <text x="${rtl ? -24 : 120}" y="70" text-anchor="${rtl ? 'end' : 'start'}" font-family="Helvetica Neue, Arial" font-weight="700" font-size="66" letter-spacing="-1.5" fill="#141414">Shopli</text>
  </g>
  ${words(294, 84, '#141414', headline[0], 'font-weight="700"')}
  ${words(390, 84, '#141414', headline[1], 'font-weight="700"')}
  ${words(468, 34, '#5C574F', line)}
  <text x="${x}" y="560" text-anchor="${rtl ? 'end' : 'start'}" font-family="Helvetica Neue, Arial" font-size="26" fill="#5C574F">www.tryshopli.com</text>
</svg>`;
}

for (const [lang, copy] of Object.entries(SHARE_COPY)) {
  const out = fileURLToPath(new URL(`../public/${shareImageFile(lang)}`, import.meta.url));
  execFileSync('rsvg-convert', ['-o', out], { input: svg(lang, copy), stdio: ['pipe', 'inherit', 'inherit'] });
  console.log(out);
}
