#!/usr/bin/env node
// Usage: node extension/pack.mjs <output folder>
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const src = join(import.meta.dirname, 'chrome');
if (!process.argv[2]) throw new Error('Usage: node extension/pack.mjs <output folder>');
const out = resolve(process.argv[2]);
mkdirSync(out, { recursive: true });
const manifest = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));

const { minimum_chrome_version: _, ...shared } = manifest;
const firefox = {
  ...shared,
  browser_specific_settings: {
    gecko: { id: 'price-history@tryshopli.com', strict_min_version: '140.0', data_collection_permissions: { required: ['browsingActivity'] } },
    gecko_android: { strict_min_version: '142.0' },
  },
};

for (const [name, m] of [['', null], ['-firefox', firefox]]) {
  const dir = mkdtempSync(join(tmpdir(), 'shopli-ext-'));
  cpSync(src, dir, { recursive: true });
  if (m) writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(m, null, 2)}\n`);
  const zip = join(out, `shopli-price-history${name}-${manifest.version}.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qrX', zip, '.', '-x', '.*'], { cwd: dir });
  rmSync(dir, { recursive: true });
  console.log(zip);
}
