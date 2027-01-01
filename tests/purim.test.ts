import test from 'node:test';
import assert from 'node:assert/strict';
import { nextPurim, purimNote } from '../lib/purim';

const day = (iso: string) => nextPurim(new Date(iso)).toISOString().slice(0, 10);

test('Purim is 14 Adar, and Adar II in a leap year', () => {
  assert.equal(day('2027-01-01T10:00:00Z'), '2027-03-23');
  assert.equal(day('2027-03-23T20:00:00Z'), '2027-03-23');
  assert.equal(day('2027-03-24T00:00:00Z'), '2028-03-12');
  assert.equal(day('2029-12-01T00:00:00Z'), '2030-03-19');
});

test('the costume note names the date in Hebrew', () => {
  assert.match(purimNote(new Date('2027-01-01T10:00:00Z')), /23 במרץ 2027/);
});
