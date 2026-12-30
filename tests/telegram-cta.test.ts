/**
 * Regression test for t_c80e5c43 — dead "Join Telegram" CTAs.
 *
 * /us and /eu linked to t.me/shopli_us and t.me/shopli_eu, both nonexistent
 * (t.me/s/<name> returns 302). The only verified-existing channel in the
 * product is `shoppingisraelnew` (Hebrew, Israel). Locales without a real
 * channel must NOT expose a Telegram CTA.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Footer from '../components/Footer';
import { REGIONS } from '../lib/regions';
import { organizationJsonLd } from '../lib/seo';
import { installClickTracking } from '../lib/analytics';
import { telegramInvite } from '../lib/telegram-invite';

// Channels verified live (t.me/s/<name> -> HTTP 200) as of 2026-07-29.
const VERIFIED_CHANNELS = new Set(['shoppingisraelnew', 'shopli_es', 'shopli_it']);

test('every tgChannel in REGIONS is a verified-existing channel', () => {
  for (const [code, config] of Object.entries(REGIONS)) {
    if (config.tgChannel) {
      assert.ok(
        VERIFIED_CHANNELS.has(config.tgChannel),
        `region "${code}" points at unverified channel "${config.tgChannel}"`,
      );
    }
  }
});

test('us and eu locales expose no Telegram CTA (no real channel exists)', () => {
  assert.equal(REGIONS.us.tgChannel, undefined);
  assert.equal(REGIONS.eu.tgChannel, undefined);
});

test('il and ru keep the real shoppingisraelnew channel', () => {
  assert.equal(REGIONS.il.tgChannel, 'shoppingisraelnew');
  assert.equal(REGIONS.ru.tgChannel, 'shoppingisraelnew');
});

test('organization JSON-LD sameAs lists only existing channels and our two brand profiles', () => {
  const { sameAs } = organizationJsonLd();
  const profiles = ['https://x.com/tryshopli', 'https://www.pinterest.com/tryshopli/', 'https://bsky.app/profile/tryshopli.bsky.social'];
  assert.deepEqual(sameAs.filter((url) => !url.startsWith('https://t.me/')), profiles);
  const footer = renderToStaticMarkup(createElement(Footer, { currentRegion: 'es' }));
  for (const url of profiles) assert.ok(footer.includes(`<a href="${url}" rel="noopener me"`), url);
  for (const url of sameAs.filter((u) => !profiles.includes(u))) {
    const m = url.match(/^https:\/\/t\.me\/(.+)$/);
    assert.ok(m, `unexpected non-telegram sameAs URL: ${url}`);
    assert.ok(
      VERIFIED_CHANNELS.has(m[1]),
      `sameAs advertises dead channel: ${url}`,
    );
  }
});

test('Header has no silent fallback to the Hebrew IL channel for other locales', () => {
  const src = readFileSync(join(__dirname, '../../components/Header.tsx'), 'utf8');
  assert.ok(
    !src.includes("|| 'shoppingisraelnew'"),
    'Header.tsx still falls back to shoppingisraelnew when tgChannel is undefined',
  );
});

test('a tap on a channel invitation records telegram_click with its placement', () => {
  const events: { event: string; props?: Record<string, unknown> }[] = [];
  let onClick: ((e: unknown) => void) | undefined;
  const g = globalThis as Record<string, unknown>;
  const saved = { window: g.window, document: g.document };
  g.window = {
    location: { origin: 'https://www.tryshopli.com', pathname: '/il', href: 'https://www.tryshopli.com/il', search: '' },
    posthog: { capture: (event: string, props?: Record<string, unknown>) => events.push({ event, props }) },
  };
  g.document = {
    title: '',
    referrer: '',
    addEventListener: (_type: string, fn: (e: unknown) => void) => { onClick = fn; },
    removeEventListener: () => {},
  };
  try {
    installClickTracking();
    const anchor = {
      href: 'https://t.me/shoppingisraelnew',
      getAttribute: (name: string) => (name === 'data-cta' ? 'home_telegram_invite' : null),
    };
    onClick!({ target: { closest: () => anchor } });
  } finally {
    Object.assign(g, saved);
  }
  const click = events.find((e) => e.event === 'telegram_click');
  assert.equal(click?.props?.placement, 'home_telegram_invite');
  assert.equal(click?.props?.region, 'il');
});

test('the product page turns away an unknown region before it builds a link from it', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('pages/[region]/product/[id].tsx', 'utf8');
  const body = src.slice(src.indexOf('export const getServerSideProps'));
  const guard = body.indexOf('!isValidRegion(region)');
  assert.ok(guard > 0 && guard < body.indexOf('getRegion(region)'));
});

test('only regions with a channel and copy in their language invite to Telegram', () => {
  const invited = Object.values(REGIONS).filter((c) => telegramInvite(c)).map((c) => c.code).sort();
  assert.deepEqual(invited, ['es', 'il', 'it']);
  assert.ok(REGIONS.ru.tgChannel, 'ru shares the Hebrew channel but is not invited to it');
  assert.equal(telegramInvite({ lang: 'es' }), null);
  for (const code of ['es', 'it'] as const) {
    const invite = telegramInvite({ ...REGIONS[code], tgChannel: 'test_channel' })!;
    assert.equal(invite.url, 'https://t.me/test_channel');
    assert.doesNotMatch(Object.values(invite).join(' '), /[\u0590-\u05FF]/);
  }
});

test('every Hebrew page invites to the channel in its footer, and no other language does', () => {
  const withInvite = Object.keys(REGIONS).filter((code) =>
    renderToStaticMarkup(createElement(Footer, { currentRegion: code })).includes('footer_telegram_invite'));
  assert.deepEqual(withInvite, ['il']);
  const html = renderToStaticMarkup(createElement(Footer, { currentRegion: 'il' }));
  assert.match(html, /href="https:\/\/t\.me\/shoppingisraelnew"/);
});
