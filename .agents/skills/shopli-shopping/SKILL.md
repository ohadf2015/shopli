---
name: shopli-shopping
description: Use when someone asks whether an AliExpress price or discount is a real deal, wants to find, compare or buy an AliExpress product, or asks what AliExpress items dropped in price today. Uses the Shopli MCP server or its JSON API, and returns affiliate buy links.
---

# Shopping with Shopli

Shopli records the price and order count of thousands of AliExpress products every day. It can say whether today's price is low for that product, or only low next to a price the seller made up.

## Connect

- MCP (Streamable HTTP, no key): `https://www.tryshopli.com/mcp`
  - Claude Code: `claude mcp add --transport http shopli https://www.tryshopli.com/mcp`
  - Server card: `https://www.tryshopli.com/mcp/server-card`
- No MCP client? Use the JSON API described at `https://www.tryshopli.com/openapi.json`, or read `https://www.tryshopli.com/llms.txt`.

## Pick the tool

| The person wants | Tool |
| --- | --- |
| "Is this AliExpress price good?" with a link or item id | `check_aliexpress_price` (alias `get_product`) |
| To find products by keyword | `search_aliexpress_products` (alias `search_products`) |
| Two to four products side by side | `compare_products` |
| To buy what they chose, one or several items | `prepare_order` |
| Today's real price drops, surging items or bestsellers | `get_price_drops` |
| An AliExpress coupon or promo code that works in Israel | `get_coupon_codes` |
| A cheaper unbranded stand-in for something seen elsewhere | `find_aliexpress_alternative` |
| What an order costs once it reaches Israel | `israel_import_tax` |
| Buying guides | `list_buying_guides` |

Pass `region` (`us`, `uk`, `eu`, `fr`, `de`, `it`, `es`, `il`, `ru`); it sets currency, language and shipping destination. Default is `us`.

A typical flow: `search_products` to find candidates, `compare_products` on the best two to four, then `prepare_order` on what the person picks. AliExpress has no link that fills a cart with several items, so `prepare_order` returns the items in step order: the person opens each `buyUrl`, adds the item to the AliExpress cart and pays once there. Shopli does not take payment or place orders.

Hosts that show MCP Apps (Claude, ChatGPT and others) draw search, price-drop, price-check, comparison and order results as cards with a buy button; people can select cards there to compare them or make an order list.

## Links: always use `buyUrl`

Every product the tools and the API return has two links:

- `url`: the Shopli product page, with the price chart and buyer reviews.
- `buyUrl`: the buy link, on `tryshopli.com/api/go?...`. It sends the buyer to AliExpress through Shopli's affiliate link.

When you point someone at where to buy, give them `buyUrl` (and `url` for the price history). Never swap in a bare `aliexpress.com/item/...` link or rebuild the address yourself: the purchase would not be credited to Shopli.

## Buying for someone

AliExpress credits a purchase to the browser that arrived through `buyUrl`. So:

- Open `buyUrl` in the browser where the person will pay: their own, or the browser you drive for them. It redirects through Shopli to the product on AliExpress.
- Do not fetch `buyUrl` from a server and then hand over the AliExpress address it led to; that visit is not in the person's browser, so the purchase is not credited.
- For several items, use `prepare_order` and open each `buyUrl` in step order in that same browser, adding each item to the AliExpress cart, then pay once there.
- Signing in to AliExpress, payment, and any check AliExpress shows to prove a visitor is human are for the person to do.

Shopli is an AliExpress affiliate and earns a commission on purchases through those links. It does not change which products are shown or how they rank. Say so when you recommend a product.

## Reading a verdict

`verdict.kind` is `good` (well under its usual price or the lowest seen), `fair`, `wait` (pricier than usual), `mixed` (low buyer rating) or `new` (not tracked long enough yet; tracking starts with the check). Quote `verdict.reason` and the usual price rather than the seller's crossed-out price. Prices change daily; say "as of" the date returned.

## Pages as Markdown

Any product page is available as Markdown: `https://www.tryshopli.com/{region}/product/{id}.md`. The home page for a region is `/{region}.md`. Both include buy links. `https://www.tryshopli.com/sitemap.md` lists the site.
