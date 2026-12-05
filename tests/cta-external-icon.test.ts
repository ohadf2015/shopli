import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(tsx|ts)$/.test(name)) out.push(full);
  }
  return out;
}

test('no deal CTA uses a text-arrow glyph; outbound buttons use the external icon, flipped in RTL', () => {
  const files = [...walk(join(ROOT, 'components')), ...walk(join(ROOT, 'pages'))];
  const arrows: string[] = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    if (/[↗→⟶]/.test(src) && /aria-hidden|cta|btn-primary|Buy now|View deal|לדיל/.test(src)) {
      for (const line of src.split('\n')) {
        if (/[↗⟶]/.test(line) || (/aria-hidden="true">→/.test(line) && /cta|deal|buy/i.test(line))) {
          arrows.push(`${f.replace(ROOT + '/', '')}: ${line.trim().slice(0, 120)}`);
        }
      }
    }
  }
  assert.deepEqual(arrows, [], `text-arrow CTAs still present:\n${arrows.join('\n')}`);

  const icon = readFileSync(join(ROOT, 'components/icons.tsx'), 'utf8');
  assert.match(icon, /rtl && name === 'external'/);
  assert.match(icon, /scaleX\(-1\)/);

  const card = readFileSync(join(ROOT, 'components/ProductCard.tsx'), 'utf8');
  assert.match(card, /<Icon name="external" size=\{16\} rtl=\{rtl\} \/>/);
  assert.match(card, /whitespace-nowrap/);

  const glance = readFileSync(join(ROOT, 'components/CollectionGlance.tsx'), 'utf8');
  assert.match(glance, /<Icon name="external"/);

  const pdp = readFileSync(join(ROOT, 'pages/[region]/product/[id].tsx'), 'utf8');
  assert.match(pdp, /data-cta="pdp_sticky"[\s\S]*<Icon name="external" size=\{16\} rtl=\{rtl\} \/>/);
  assert.match(pdp, /data-cta="pdp_main"[\s\S]*<Icon name="external" size=\{16\} rtl=\{rtl\} \/>/);
});
