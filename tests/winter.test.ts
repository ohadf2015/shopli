import test from 'node:test';
import assert from 'node:assert/strict';
import { WINTER_COPY, WINTER_SLOTS, distinct, kwh } from '../lib/winter';
import { slotMatches } from '../lib/slot-match';

const rule = (key: string) => WINTER_SLOTS.find((s) => s.key === key)!;

test('winter slots keep warmth gear and reject look-alikes', () => {
  assert.ok(slotMatches('USB Rechargeable Hand Warmer 6000mAh', rule('hands')));
  assert.ok(slotMatches('Portable Space Heater for Desk', rule('room')));
  assert.ok(!slotMatches('Electric Heater for Aquarium Water', rule('room')));
  assert.ok(!slotMatches('3D Printer Heated Blanket Pad', rule('bed')));
  assert.ok(!slotMatches('12V Heating Mat Heated Mattress for Car RV', rule('bed')));
  assert.ok(!slotMatches('Portable 2000W Space Heater with Fan', rule('room')));
  assert.ok(!slotMatches('USB Heated Gloves Accessory Heating Hand Warmer', rule('hands')));
  assert.ok(!slotMatches('Warm White LED String Lights', rule('body')));
});

test('every language names every section', () => {
  for (const [lang, c] of Object.entries(WINTER_COPY)) {
    for (const { key } of WINTER_SLOTS) {
      assert.ok(c.names[key] && c.lines[key] && c.tips[key], `${lang} ${key}`);
    }
  }
  assert.equal(kwh(1000, 4), 4);
});

test('near-identical relistings show once', () => {
  const titles = ['Hand Warmers Rechargeable 2 Pack, Slim', 'Hand Warmers Rechargeable 2 Pack, Mini', 'USB Heated Gloves'];
  assert.equal(distinct(titles.map((title) => ({ title }))).length, 2);
});
