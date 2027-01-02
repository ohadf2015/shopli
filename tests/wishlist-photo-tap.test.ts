import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (f: string) => readFileSync(join(process.cwd(), f), 'utf8');

test('a tap on the photo of a card reaches the link under it, and the button on the photo still works', () => {
  for (const file of ['components/ProductCard.tsx', 'pages/[region]/wishlist.tsx']) {
    const src = read(file);
    const link = src.indexOf('className="absolute inset-0 z-0"');
    assert.ok(link > 0, `${file}: the card's link`);
    const card = src.slice(link);
    const photo = card.slice(0, card.indexOf('<img'));
    assert.match(photo, /<div className="[^"]*\bpointer-events-none\b[^"]*"/, `${file}: the photo sits on top of the link`);
    const button = card.slice(card.indexOf('<button'), card.indexOf('<svg'));
    assert.match(button, /\bpointer-events-auto\b/, `${file}: the button on the photo`);
  }
});
