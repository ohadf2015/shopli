import test from 'node:test';
import assert from 'node:assert/strict';
import { stripTitle, usualFor } from '../components/DealStrip';

test('strip titles use the two lines of the tile and drop a "Pcs/Set" pack count', () => {
  assert.equal(
    stripTitle('3-12 Pcs/Set Magnetic Cable Clips Cable Organiser Adjustable Cord Holder Under Desk'),
    'Magnetic Cable Clips Cable Organiser'
  );
  assert.equal(stripTitle('2Pcs/Sets Silicone Kitchen Utensil Set Spatula'), 'Silicone Kitchen Utensil Set Spatula');
  // A plain pack count is still dropped by the shared headline cleanup.
  assert.equal(stripTitle('3PCS 6A 100W Type C Super Fast Charging Cable Data Cord'), '6A 100W Type C Super Fast Charging Cable');
  // Longer than the old 26-character cut, within about 42.
  const t = stripTitle('coldSky Hand Warmers Rechargeable 2 Pack Magnetic Electric Hand Warmer with Digital Display');
  assert.ok(t.length > 26 && t.length <= 42, t);
  // A title that is only a pack count keeps its words.
  assert.ok(stripTitle('3 Pcs/Set').length > 0);
});

test('the crossed-out usual price shows only on a real drop with a recorded usual price', () => {
  assert.equal(usualFor({ tone: 'drop', usual: 4.5, price: 3.19 }), 4.5);
  assert.equal(usualFor({ tone: 'drop', price: 3.19 }), null);
  assert.equal(usualFor({ tone: 'hot', usual: 4.5, price: 3.19 }), null);
  assert.equal(usualFor({ tone: 'drop', usual: 3.19, price: 3.19 }), null);
  assert.equal(usualFor({ tone: 'drop', usual: 3, price: 3.19 }), null);
});
