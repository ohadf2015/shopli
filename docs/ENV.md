# Environment variables

Names only. Values live in Vercel (production) and in your local `.env.local`.

```

# AliExpress affiliate API (required)
ALIEXPRESS_APP_KEY=
ALIEXPRESS_APP_SECRET=
ALIEXPRESS_TRACKING_ID=
NEXT_PUBLIC_ALIEXPRESS_TRACKING_ID=
# Optional. Calls a day after which background jobs stop, 120000 by default (docs/aliexpress-calls.md).
ALIEXPRESS_DAILY_CALLS=
# Optional. 1 makes product pages ask AliExpress on every render again instead of using the saved copy.
PDP_LIVE_FIRST=

# Neon Postgres (reviews, price history, affiliate clicks and orders)
DATABASE_URL=
NEON_DATABASE_URL=

# Vercel cron auth, the /admin page (import + Earnings panel), and the key the
# email confirm and unsubscribe links are signed with: rotating it breaks the
# links in mail already sent.
CRON_SECRET=
ADMIN_TOKEN=

# Telegram channel posts and email
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHANNEL_ID=
# Daily posts on Bluesky. The handle (tryshopli.bsky.social) and an app password made
# in Bluesky under Settings, Privacy and security, App passwords. While either is
# unset the job skips and says so.
BLUESKY_HANDLE=
BLUESKY_APP_PASSWORD=
RESEND_API_KEY=
RESEND_FROM_EMAIL=
# Optional. Postal address printed in marketing email footers. While it is unset,
# lib/mail.ts refuses every marketing send (Israel s.30A, CAN-SPAM and German law
# require one). Confirmation and price-alert mail do not need it.
MAIL_POSTAL_ADDRESS=

# AI helpers
AI_GATEWAY_API_KEY=
OPENROUTER_API_KEY=

# Other stores (optional, docs/OTHER-STORES.md). One CSV product feed link
# per region; a region without one shows AliExpress only.
SHEIN_FEED_URL_US=
SHEIN_FEED_URL_UK=
SHEIN_FEED_URL_FR=
SHEIN_FEED_URL_IL=
SHEIN_FEED_URL_DE=
SHEIN_FEED_URL_IT=
SHEIN_FEED_URL_ES=
SHEIN_FEED_URL_EU=

# Site and analytics
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_GA4_ID=
NEXT_PUBLIC_GA_ID=
NEXT_PUBLIC_BOI_USD_ILS=
```
