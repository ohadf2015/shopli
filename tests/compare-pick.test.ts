import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headlineListing } from '../lib/compare-pick';

const l = (id: string, price: number, title: string) => ({ id, price, title });

test('a filter or a key switch never stands for the product', () => {
  const press = [
    l('moka', 7.95, 'Classic Stovetop Moka Pot'),
    l('p1', 36.79, 'TIMEMORE French Press Coffee Press'),
    l('p2', 32.99, 'TIMEMORE French Press Tea Maker'),
    l('filter', 2.89, 'Reusable Metal Filter For French Press'),
  ];
  assert.equal(headlineListing(press, ['French Press'])?.id, 'p2');
  const keys = [l('switch', 2.85, 'V3 Switches Mechanical Keyboard Linear'), l('kb', 77.39, 'AULA F75 Mechanical Keyboard')];
  assert.equal(headlineListing(keys, ['Mechanical Keyboard'])?.id, 'kb');
});

test('no listing names the product: no price is shown', () => {
  assert.equal(headlineListing([l('a', 575, 'Semi-automatic Coffee Machine')], ['Drip Coffee Maker']), null);
  assert.equal(headlineListing(undefined, ['French Press']), null);
});
