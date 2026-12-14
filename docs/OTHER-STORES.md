# Other stores beside AliExpress

A product page can show one quiet line under the Buy button: a similar item at
another store, with that store's own price from its product feed. The main Buy
button stays the AliExpress item the page is about.

Search shows them too (`lib/store-search.ts`): up to two rows in the live
results under the search box and up to four cards on the results page. They sit
in a group of their own, headed with the store's name, at the store's price and
with its own link. They are offers for the words searched, so nothing there says
or suggests that an offer is the same item as one from AliExpress, or cheaper.

Nothing shows until a feed is set. Each store is turned on per region with one
environment variable holding the feed's download link (`lib/stores.ts`).

## Shein

| Region | Network | Variable |
| --- | --- | --- |
| us | Awin, SHEIN US | `SHEIN_FEED_URL_US` |
| uk | Awin, SHEIN UK | `SHEIN_FEED_URL_UK` |
| fr | Awin or Admitad | `SHEIN_FEED_URL_FR` |
| il | Admitad | `SHEIN_FEED_URL_IL` |
| de, it, es, eu | Admitad | `SHEIN_FEED_URL_DE` and so on |

Steps, once a program has approved the site:

1. In Awin, open Toolbox, then Create-a-Feed. Pick the SHEIN program, CSV
   format (gzip is fine) and at least these columns: `aw_product_id`,
   `product_name`, `aw_deep_link`, `search_price`, `currency`,
   `merchant_image_url`, `merchant_category`, `in_stock`. Copy the download link.
2. In Admitad, open the Shein program's product feed, choose CSV, and copy the
   link. Its columns (`id`, `name`, `url`, `price`, `currencyId`, `picture`,
   `categoryId`, `available`) are read as well.
3. Put each link in Vercel as the variable for its region, then redeploy.

The nightly job `/api/cron/store-feeds` (02:30 UTC) imports each feed into the
`store_offers` table, up to 150,000 offers per feed. Offers the feed stops
listing are removed after three days. A feed's price shows only when its
currency matches the region's. The same job creates the spelling index search
uses (`store_offers_title_trgm`, with the `pg_trgm` extension).

The pages' `img-src` policy (`next.config.js`) has to list the host a feed's
pictures come from. Until it does, the cards show a plain package icon.

## Matching

`lib/store-match.ts` compares titles word by word and keeps an offer only when
at least two meaningful words match, the score passes `MIN_SCORE`, and the
price is between 0.4 and 2.5 times the AliExpress price. The line always says
"similar item", because two stores' titles never prove they sell the same
product.

## Stores left out on purpose

- Amazon Associates: its operating policy says the site must not have price
  tracking or price alerts unless Amazon agrees. Shopli has both.
- Walmart: its affiliate terms ban price tracking and sites that mainly serve
  visitors outside the US.
- eBay Partner Network: its API licence does not allow eBay content on the same
  page as other stores' content.
