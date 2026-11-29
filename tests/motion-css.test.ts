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
