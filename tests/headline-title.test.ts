import test from 'node:test';
import assert from 'node:assert/strict';
import { headlineTitle } from '../lib/titles';

test('a long seller title becomes a short headline made only of its own words', () => {
  assert.equal(
    headlineTitle('10/100pcs Cable Organizer Straps Self-Adhesive Hook & Loop Cord Management Reusable Cable Ties for Computer Desk Tidy Wire Strap'),
    'Cable Organizer Straps Self-Adhesive Hook & Loop Cord',
  );
  assert.equal(
    headlineTitle('Deep Wave 250 Density 13x6 Lace Front Human Hair Wigs Brazilian 30 40 Inches Curly Water Wave HD 13x4 Lace Frontal Wig'),
    'Deep Wave 250 Density 13x6 Lace Front Human Hair Wigs',
  );
  assert.equal(
    headlineTitle('Wireless Lapel Microphone, Lightning Connector Only, mini Clip Microphone, Suitable for Live Streaming'),
    'Wireless Lapel Microphone',
  );
});

test('a title that is already short is left alone', () => {
  assert.equal(headlineTitle('Baseus 45W Mini Power Bank'), 'Baseus 45W Mini Power Bank');
  assert.equal(headlineTitle(''), '');
});

test('the headline never ends on a dangling separator and never gets too short', () => {
  const h = headlineTitle('USB C Hub, 7 in 1');
  assert.ok(h.length >= 8);
  assert.ok(!/[,&\-/]$/.test(headlineTitle('Mini Portable Fan & Light & Clock & Speaker & Radio & Lamp & Charger Combo Set Device')));
});

test('a pack count in another language and its list words are trimmed too', () => {
  assert.equal(
    headlineTitle('10-100 unidades: clips organizadores de cables autoadhesivos para escritorio, soporte de cable USB'),
    'Clips organizadores de cables autoadhesivos',
  );
});
