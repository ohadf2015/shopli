import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { wantsMarkdown } from '../lib/home-markdown';
import { detectDealsLang } from '../lib/deals';

const nextConfig = require(path.join(process.cwd(), 'next.config.js')).base;

type Rule = { source: string; destination: string; has?: Array<{ key: string; value: string }> };
const matches = (rule: Rule, value: string) => new RegExp(`^${rule.has![0].value}$`).test(value);

test('the home markdown rewrite fires exactly when wantsMarkdown does', async () => {
  const { beforeFiles } = await nextConfig.rewrites();
  const rule: Rule = beforeFiles.find((r: Rule) => r.destination.startsWith('/api/home-markdown'));
  for (const accept of [
    'text/markdown',
    'text/markdown, text/html;q=0.8',
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'text/html, text/markdown;q=0.5',
    'text/markdown;q=0',
    '*/*',
  ]) {
    assert.equal(matches(rule, accept), wantsMarkdown(accept), accept);
  }
});

test('the deals Hebrew rewrite fires exactly when detectDealsLang says he', async () => {
  const { beforeFiles } = await nextConfig.rewrites();
  const rule: Rule = beforeFiles.find((r: Rule) => r.source === '/deals');
  for (const lang of ['he-IL,he;q=0.9,en-US;q=0.8', 'he', 'he-IL', 'en-US,en;q=0.9,he;q=0.8', 'hu-HU', 'heb', 'en']) {
    assert.equal(matches(rule, lang), detectDealsLang(lang) === 'he', lang);
  }
});
