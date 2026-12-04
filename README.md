# True Fit Flooring

Shopify storefront for True Fit Flooring, built on Shopify's open-source **Dawn** theme (MIT, see
`theme/LICENSE.md`) with the existing True Fit Flooring branding, photography and customer journey.

- `theme/` - the Shopify theme (Liquid, JSON templates, assets, config, locales).
- `shopify-setup/` - merchant data to load into the store: `products.csv`, metafield/collection GraphQL,
  `privacy-policy.html`.
- `docs/SETUP.md` - install, store configuration, architecture, privacy-policy review list, deposits and limitations.

Quick start (needs the Shopify CLI):

```bash
cd theme
shopify theme check
shopify theme dev --store <store>.myshopify.com
```

Status: linted and browser-tested locally; not yet uploaded to a live store. See `docs/SETUP.md`.
