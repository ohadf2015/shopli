# Chrome Web Store listing

**Name:** Shopli price history for AliExpress

**Summary:** See the prices Shopli recorded for an AliExpress product over the last 14 days, on the product page itself.

**Category:** Shopping

**Languages:** English, Hebrew, German, French, Spanish, Italian, Russian

**Homepage:** https://www.tryshopli.com/

**Support:** https://www.tryshopli.com/eu/contact

**Privacy policy:** https://www.tryshopli.com/extension-privacy

## Description

Shopli records the prices of thousands of AliExpress products every day. This extension shows that record on the product page you already have open.

A small panel in the corner of the page shows:

- a chart of the prices Shopli recorded in the last 14 days
- the latest, lowest and highest of those prices
- one plain sentence on how the latest price compares

The seller's crossed-out list price is never used. Every figure is a price Shopli recorded itself.

Shopli does not have every product. When it has no record, the panel says so, and you can ask Shopli to start recording the price once a day. With fewer than five prices it shows what it has and does not judge the price. New-shopper deals, coupons, product options and delivery can make the price you pay different from the recorded one.

Prices are recorded for deliveries to the United States, the United Kingdom, Israel, Germany, France, Italy and Spain. Other EU countries see the prices for deliveries to France, and the panel names the country it uses. Outside the US the current record starts in mid-December 2026, so charts there are shorter at first.

Privacy: when you open an AliExpress product page, the extension sends the product number and your price region to tryshopli.com. It sends no account details and no cookies, and it has no analytics or ads.

Affiliate disclosure: Shopli is an AliExpress affiliate. The extension does not change AliExpress links and adds no affiliate codes. The panel links to the product's page on Shopli, and Shopli may earn a commission if you buy through a link there.

Shopli is independent and is not made or endorsed by AliExpress.

## Single purpose

Show the prices Shopli recorded over the last 14 days for the AliExpress product on the open page.

## Permission justification

**API permissions:** none.

**Site access** (content script matches `https://*.aliexpress.com/item/*` and `https://*.aliexpress.us/item/*`): the panel appears on AliExpress product pages only. The script reads the product number from the page address and the delivery country from the AliExpress settings cookie, so it can show prices for the right country.

**tryshopli.com:** needs no permission. The price check accepts browser requests from Shopli and from AliExpress item pages, where the panel runs.

**Remote code:** no. All code is in the package. The extension only receives price data as JSON.

## Data use answers

- Web history: yes. The product number of each AliExpress product page the user opens is sent to tryshopli.com to look up its price record.
- Location: yes, as a region only. The price region (such as US or IL) comes from the delivery country set on AliExpress.
- Personal details, health, payment, sign-in, messages, user activity, website content: no.
- Data is not sold, not used for anything other than the single purpose, and not used for credit or lending decisions.
