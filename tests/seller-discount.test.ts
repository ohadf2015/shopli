import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// A seller's list price is not proof of a drop (see lib/verdict.ts), so card surfaces never print it.
test('card surfaces never present the seller list price as a discount', () => {
  for (const f of [
    'components/ProductCard.tsx',
    'components/TrendingRail.tsx',
    'components/PersonalRails.tsx',
    'components/PdpRail.tsx',
    'pages/[region]/wishlist.tsx',
    'pages/[region]/compare/index.tsx',
  ]) {
    const src = readFileSync(join(process.cwd(), f), 'utf8');
    assert.doesNotMatch(src, /line-through|-\{(p|item|product)\.discount\}|badge: `−/, f);
  }
});
