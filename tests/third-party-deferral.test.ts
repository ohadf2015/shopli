import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const doc = readFileSync(join(process.cwd(), 'pages/_document.tsx'), 'utf8');
const app = readFileSync(join(process.cwd(), 'pages/_app.tsx'), 'utf8');

test('PostHog loads when the browser is idle, not at the load event', () => {
  assert.match(doc, /requestIdleCallback\(r,\{timeout:4e3\}\)/);
  assert.doesNotMatch(doc, /addEventListener\("load",r\)/);
});

test('no early connection to the Google tag manager', () => {
  assert.doesNotMatch(doc, /rel="preconnect" href="https:\/\/www\.googletagmanager\.com"/);
});

test('third-party scripts load after the page, and click tracking is installed by the app itself', () => {
  assert.doesNotMatch(app, /strategy="afterInteractive"/);
  assert.match(app, /installClickTracking\(\)/);
});
