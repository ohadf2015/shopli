# Product

<!-- impeccable:product-schema 1 -->

Written 2026-12-09 without an interview: the owner asked for the work to go ahead unattended. Facts marked *(inferred)* come from the code, analytics and order data, not from the owner; confirm or correct them.

## Platform

web

## Users

- Shoppers who already have an AliExpress product in mind and want to know whether today's price is a good one. Most of the money comes from visitors whom ChatGPT sends straight to a product page.
- Shoppers in nine regions (il, ru, eu, uk, us, fr, de, it, es), each served in its own language and currency. Israel is not the default audience.
- Mostly on phones *(inferred: about half of product-page clicks come from the phone-only sticky buy bar)*.

## Product Purpose

Shopli tracks AliExpress prices and sends shoppers to AliExpress through affiliate links. Success is an affiliate click (`affiliate_click` / `growth:affiliate_click`), and after that an order the affiliate portal attributes. Product pages produce about 80% of clicks. Home rails, guides and social had not produced a matched order as of 2026-12.

## Positioning

The price verdict is based on Shopli's own daily price readings, not the seller's "list price". A drop is shown only when Shopli recorded it. The page shows prices in the visitor's currency, with Israeli duty and VAT worked out.

## Operating Context

- The visitor lands on a product page, reads the price, the verdict and reviews, then clicks out to AliExpress. Buyers often end up buying a sibling item in the same category.
- Each region has its own copy of every page. The visitor's region is guessed in the browser, so the cached HTML is the same for everyone.
- Pages are server-rendered and cached on a CDN. AliExpress API answers are cached in Neon.

## Capabilities and Constraints

- Next.js pages router, Tailwind v3, Vercel. Preview builds are skipped, so changes are checked on production.
- Every out-click goes through `/api/go` and carries a `data-cta` placement.
- Growth Radar grades product-page changes over 28-day windows. Record each one as an intervention and note what it overlaps.
- Google Merchant Center bans affiliates; no shopping ads.

## Brand Commitments

- The name is Shopli, with the existing orange, navy and cream palette.
- Public copy must read as written by a person. Run the humanizer pass first.
- Never show a seller's list price as a discount.

## Evidence on Hand

- Real buyer reviews and buyer photos from AliExpress, shown with their country.
- Shopli's own price history for each product.
- No testimonials, press or user counts of Shopli's own exist. Don't invent any.

## Product Principles

1. The product page is the product. Rank work by what helps a ChatGPT visitor on that page.
2. Only claim what our own data shows: verified drops, never seller list prices.
3. Every region gets its own language and currency. Never ship to one region only unless the owner names it.
4. Measure before and after. Treat bots as noise: /eu/compare's traffic is bots.

## Accessibility & Inclusion

RTL for Hebrew. The focus ring must have at least 3:1 contrast (`--shopli-orange-text`). Hover effects run only on devices that hover. Respect reduced motion.
