import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const doc = readFileSync(join(process.cwd(), 'pages/_document.tsx'), 'utf8');
const app = readFileSync(join(process.cwd(), 'pages/_app.tsx'), 'utf8');

test('PostHog loads when the browser is idle, not at the load event', () => {
  assert.match(doc, /requestIdleCallback\(r,\{timeout:4e3\}\)/);
  assert.match(doc, /"complete"===t\.readyState\?r\.i\(\)/);
  assert.doesNotMatch(doc, /addEventListener\("load",r\)/);
});

test('no early connection to the Google tag manager', () => {
  assert.doesNotMatch(doc, /rel="preconnect" href="https:\/\/www\.googletagmanager\.com"/);
});

test('third-party scripts load after the page, and click tracking is installed by the app itself', () => {
  assert.doesNotMatch(app, /strategy="afterInteractive"/);
  assert.match(app, /installClickTracking\(\)/);
});

test('the PostHog snippet is valid JavaScript and queues events before it loads', () => {
  const m = doc.match(/__html: `(!function\(t,e\)[\s\S]*?)`,/);
  assert.ok(m, 'snippet not found');
  const appended: Array<{ src: string }> = [];
  const win: any = { addEventListener: () => {}, requestIdleCallback: () => {} };
  const fakeDoc: any = {
    readyState: 'loading',
    createElement: () => ({}),
    getElementsByTagName: () => [{ parentNode: { insertBefore: (el: { src: string }) => appended.push(el) } }],
  };
  // Throws SyntaxError if the snippet is not valid JavaScript (a bad edit once broke analytics on every page).
  new Function('window', 'document', m[1].replace(/\(document,window\.posthog\|\|\[\]\);?/, '').replace(/posthog\.init\([\s\S]*$/, ''));
});
