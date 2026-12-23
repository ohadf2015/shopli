import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONSENT_DEFAULT_SCRIPT } from '../lib/consent';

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
