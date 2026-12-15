import test from 'node:test';
import assert from 'node:assert/strict';
import { TREND_LANGS, trendHubDescription } from '../lib/trend-page-copy';

const US = ['Cat Toy', 'Magnetic Desk Lamp', 'Steam Hair Brush', 'Water Shoes', 'Cordless Air Duster'];
const EU = ['Window Groove Brush', 'Hair Trimmer', 'Heated Jacket', 'Cable Organizer'];

test('regions that share a language get different trend hub descriptions', () => {
  assert.notEqual(trendHubDescription('en', US, 'USD'), trendHubDescription('en', EU, 'EUR'));
  // The same product types still differ by currency.
  assert.notEqual(trendHubDescription('en', US, 'USD'), trendHubDescription('en', US, 'GBP'));
});

test('a trend hub description fits in a search result and names at least one product type', () => {
  for (const lang of TREND_LANGS) {
    const text = trendHubDescription(lang, US, 'EUR');
    assert.ok(text.length >= 50 && text.length <= 160, `${lang}: ${text.length}`);
    assert.ok(text.includes('Cat Toy'), lang);
  }
  assert.match(trendHubDescription('en', ['Cat Toy'], 'USD'), /Cat Toy\. 1 /);
});
