import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('personal screens are starred in recordings and kept out of click text', () => {
  const screens: [string, number][] = [
    ['pages/[region]/wishlist.tsx', 1],
    ['pages/admin/index.tsx', 1],
    ['pages/admin/import.tsx', 1],
    ['components/PersonalRails.tsx', 2],
    ['components/PriceDropAlert.tsx', 1],
    ['components/DealAlertsForm.tsx', 1],
    ['components/SearchPanel.tsx', 1],
  ];
  for (const [file, expected] of screens) {
    const marked = readFileSync(file, 'utf8').match(/ rr-mask" data-gr-no-capture=""/g) ?? [];
    assert.equal(marked.length, expected, file);
  }
});

test('saved items put no words or amounts into attributes, which recordings keep', () => {
  for (const file of ['pages/[region]/wishlist.tsx', 'components/WishlistBasket.tsx']) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /\sdata-(product-title|price|price-move|basket-total)=/, file);
    assert.match(source, /ref=\{offDom\(\{ 'data-product-title'/, file);
  }
  assert.match(readFileSync('lib/analytics.ts', 'utf8'), /shopliTrack\?\.\[name\]/);
});

test('money screens are left out of Growth Radar recordings, first render included', () => {
  for (const file of ['pages/[region]/wishlist.tsx', 'pages/admin/index.tsx', 'pages/admin/import.tsx']) {
    assert.match(readFileSync(file, 'utf8'), / gr-no-record rr-mask" data-gr-no-capture=""/, file);
  }
});

test('PostHog recordings star the same screens', () => {
  assert.match(readFileSync('pages/_document.tsx', 'utf8'), /maskTextSelector:"\[data-ph-mask\],\.rr-mask"/);
});
