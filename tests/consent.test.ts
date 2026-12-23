import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSENT_DEFAULT_SCRIPT, consentTiming, NO_STORE_SCRIPT } from '../lib/consent';

test('Google storage starts denied for the EEA, UK and Switzerland only', () => {
  const calls: unknown[][] = [];
  new Function('gtag', CONSENT_DEFAULT_SCRIPT)((...args: unknown[]) => calls.push(args));
  const [command, mode, params] = calls[0] as [string, string, Record<string, unknown> & { region: string[] }];
  assert.deepEqual([command, mode], ['consent', 'default']);
  for (const key of ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage']) assert.equal(params[key], 'denied');
  assert.equal(new Set(params.region).size, 32);
  assert.ok(params.region.includes('GB') && params.region.includes('CH'));
  assert.ok(!params.region.includes('IL') && !params.region.includes('US'));
});

test('the middleware mark and the snippet agree: EEA drops stored ids, Israel keeps them', () => {
  for (const [country, noStore] of [['DE', true], ['GB', true], ['IL', false], [null, false]] as const) {
    const description = /desc="(\d)"/.exec(consentTiming(country))![1];
    const window: { __shopliNoStore?: boolean } = {};
    const stored: Record<string, string> = { gr_did: 'x', ph_a_posthog: 'x', shopli_alert_email: 'a@b.c' };
    const localStorage = { removeItem: (k: string) => delete stored[k] };
    const written: string[] = [];
    const document = { get cookie() { return 'gr_did=x; other=1'; }, set cookie(v: string) { written.push(v.split('=')[0]); } };
    new Function('window', 'performance', 'document', 'location', 'localStorage', 'Object', NO_STORE_SCRIPT)(
      window,
      { getEntriesByType: () => [{ serverTiming: [{ name: 'consent', description }] }] },
      document,
      { hostname: 'www.tryshopli.com' },
      localStorage,
      { keys: () => Object.keys(stored) },
    );
    assert.equal(window.__shopliNoStore, noStore, String(country));
    assert.deepEqual(Object.keys(stored), noStore ? ['shopli_alert_email'] : ['gr_did', 'ph_a_posthog', 'shopli_alert_email']);
    assert.deepEqual(written, noStore ? ['gr_did', 'gr_did'] : []);
  }
});

test('the visitors who get no stored ids are not session recorded by PostHog or Growth Radar', () => {
  assert.match(readFileSync('pages/_document.tsx', 'utf8'), /disable_session_recording:!!window\.__shopliNoStore,/);
  assert.match(readFileSync('pages/_app.tsx', 'utf8'), /data-replay=\{[^}]*__shopliNoStore \? 'off'/);
});
