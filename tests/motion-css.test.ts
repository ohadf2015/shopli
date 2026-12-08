import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(process.cwd(), 'styles/globals.css'), 'utf8');

function keyframes(name: string): string {
  const start = css.indexOf(`@keyframes ${name} {`);
  assert.ok(start >= 0, `missing @keyframes ${name}`);
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1);
  }
  throw new Error(`unclosed @keyframes ${name}`);
}

test('server-rendered first-screen motion never starts at opacity 0', () => {
  for (const selector of ['.fade-in', '.trend-card', '.sale-hero']) {
    const rule = css.match(new RegExp(`\\${selector} \\{[^}]*animation: ([\\w-]+)`));
    assert.ok(rule, `${selector} has no animation`);
    assert.doesNotMatch(keyframes(rule[1]), /opacity/, `${selector} animates opacity`);
  }
});

test('reduced motion collapses every animation and transition', () => {
  const block = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  for (const prop of ['animation-duration', 'animation-delay', 'transition-duration']) {
    assert.match(block, new RegExp(`${prop}: 0[.\\w]*m?s !important`));
  }
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*@view-transition/);
});

test('scroll stays native: no page-wide smooth scrolling, no blur on the sticky header, no vertical trap in rails', () => {
  const read = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');
  assert.doesNotMatch(css, /(^|\n)\s*html\s*\{\s*scroll-behavior:\s*smooth/, 'html must not smooth-scroll on every page');
  assert.doesNotMatch(read('components/Header.tsx'), /backdrop-blur/, 'the sticky header must not blur what scrolls under it');
  assert.match(read('components/PersonalRails.tsx'), /overflow-x-auto overflow-y-hidden/, 'fixed-height rails must not become vertical scroll containers');
});
