# Environment variables

Names only. Values live in Vercel (production) and in your local `.env.local`.

```

# AliExpress affiliate API (required)
ALIEXPRESS_APP_KEY=
ALIEXPRESS_APP_SECRET=
ALIEXPRESS_TRACKING_ID=
NEXT_PUBLIC_ALIEXPRESS_TRACKING_ID=

# Neon Postgres (reviews, price history, affiliate orders)
DATABASE_URL=
NEON_DATABASE_URL=

# Vercel cron auth, and the /admin page (import + Earnings panel)
CRON_SECRET=
ADMIN_TOKEN=

# PostHog personal key, query:read on the Shopli project: matches affiliate orders to clicks
POSTHOG_PERSONAL_API_KEY=

# Telegram channel posts and email
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHANNEL_ID=
RESEND_API_KEY=
RESEND_FROM_EMAIL=

# AI helpers
AI_GATEWAY_API_KEY=
OPENROUTER_API_KEY=

# Site and analytics
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_OG_IMAGE_URL=
NEXT_PUBLIC_GA4_ID=
NEXT_PUBLIC_GA_ID=
NEXT_PUBLIC_BOI_USD_ILS=
FEATURE_TRENDING=
```
