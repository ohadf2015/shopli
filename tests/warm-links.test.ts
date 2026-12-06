import test from 'node:test';
import assert from 'node:assert/strict';
import { warmQueue } from '../lib/warm-links';

test('warms each page once, two at a time, and stops at the cap unless the visitor is about to tap', async () => {
  const started: string[] = [];
  const finish: Array<() => void> = [];
  const warm = warmQueue((p) => { started.push(p); return new Promise<void>((r) => finish.push(r)); }, 3, 2);

  ['/a', '/a', '/b', '/c', '/d'].forEach((p) => warm(p));
  assert.deepEqual(started, ['/a', '/b']);

  warm('/tap', true);
  finish.shift()!();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(started, ['/a', '/b', '/tap']);

  finish.splice(0).forEach((f) => f());
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(started, ['/a', '/b', '/tap', '/c']);
});

test('a failed fetch frees its slot', async () => {
  const started: string[] = [];
  const warm = warmQueue((p) => { started.push(p); return Promise.reject(new Error('offline')); }, 5, 1);
  warm('/a');
  warm('/b');
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(started, ['/a', '/b']);
});
