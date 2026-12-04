# True Flooring Shop

Storefront for True Flooring Shop, built on Shopify's open-source **Dawn** theme
(the free default Shopify theme, MIT licensed; see `theme/LICENSE.md`).

## Layout

- `theme/` - the Shopify theme (Liquid, JSON templates, assets, config, locales).
- `theme/templates/index.json` - homepage; hero heading is set to "True Flooring Shop".

## Run it locally

Requires Node.js 18+ and the Shopify CLI.

```bash
npm i -g @shopify/cli@latest
cd theme
shopify theme dev --store <your-store>.myshopify.com
```

## Publish to your store

```bash
cd theme
shopify theme push --store <your-store>.myshopify.com            # upload as unpublished theme
shopify theme push --store <your-store>.myshopify.com --unpublished
shopify theme publish --store <your-store>.myshopify.com         # make it live (confirm when prompted)
```

Products, collections, and pages are managed in the Shopify admin, not in this repo.
