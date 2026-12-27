# Trend themes

A theme is one page about something people are searching for this week (a series, a holiday, a way to spend an evening) at `/{region}/trend/{slug}`, with four to six kinds of product that fit it. The daily engine (`docs/trend-engine.md`) covers single product types and skips films, games and news, so themes are chosen by a person or an assistant and written in `lib/trend-themes.ts`. Products, prices, orders and picks are looked up live, so a page needs no upkeep after it is written.

Regions: us, uk, eu (English) and il (Hebrew). Google is shown the `/eu` copy, like the guides; other search engines and assistants read all of them.

## Finding a trend

1. Google Trends, "Trending now", past 7 days, for the US, UK and Israel: `https://trends.google.com/trending?geo=US&hours=168&category=N`. Categories worth reading: 4 entertainment, 6 games, 8 hobbies, 16 shopping, 2 beauty, 18 technology. Take rows marked active.
2. Slower trends: Google's year in search and Pinterest Predicts.
3. Dates that are coming: `lib/trend-calendar.ts`. Orders need about a month, so a holiday page goes up four to six weeks ahead.
4. Drop it when: AliExpress has few generic products for it, it is about a person or a news event, it invites health claims, or safety bodies are warning about the product.

## Adding a page

1. Test each search at `/api/products/search?q=...&region=us`. Keep a section when several listings fit with 100 orders or more. Note the words that let the wrong things in.
2. Look at the photos of the best listings. A listing can copy a film while its title says nothing: add its number to `LOOKALIKES`.
3. Copy a theme in `lib/trend-themes.ts`. Two searches per section at most, facts with the page each was read on, both languages, first and last day. Start with `draft: true`.
4. A theme named after somebody's work carries a `notice` saying it is not official, uses none of its art, and shows generic products only. `OWNED_NAMES` drops listings that use a protected name; add new names there. AliExpress's affiliate agreement makes the publisher answer for infringing promotions.
5. `npm test` and `npm run check:copy`, then release. Open the draft at its address on a phone width in each region, in Hebrew too. Fix what does not fit.
6. Remove `draft: true` and release again. The page joins the trend hub, `/trending`, site search, the sitemap and llms.txt, and IndexNow announces it the next morning.

After its last day a page sends visitors to the trend hub by itself.
