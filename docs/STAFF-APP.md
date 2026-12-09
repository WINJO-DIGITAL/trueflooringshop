# True Fit staff area inside Shopify

A private Shopify app (`staff-app/`) that adds the old bespoke portal's job-running tools to the Shopify admin,
so the separate true-fit-flooring project can be retired later. Shopify handles sign-in, staff accounts,
payments, orders, receipts and refunds; the app adds what Shopify doesn't have.

## Feature parity with the old portal

| Old portal (/app) | In Shopify | Status |
|---|---|---|
| Enquiries (pipeline, notes, lost reasons, source) | Enquiries page + detail | Built |
| Website Book/Contact forms feed enquiries | App Proxy `/apps/true-fit/enquiry` (signed by Shopify) | Endpoint built; theme forms to be pointed at it |
| Customers | Customer record per enquiry; Shopify customers via scopes | Basic built |
| Visit diary + offering times, overlap check | Diary + "offer this time" on enquiry | Built (customer self-booking page: next) |
| Quotes (lines, VAT, owner-only discounts) | Quotes page, same money rules (tested) | Built |
| Deposits | Shopify draft order for the deposit, invoice link | Built (nothing is charged until the customer pays) |
| Texts to send / Alerts / Emails sent | Texts & alerts page; opt-outs respected | Built (staff tap "Open in Messages"; no auto-sending) |
| Opt-out / consent rules | Same tested rules copied over | Built |
| Monthly report | Report page (30 days: stages, sources, lost reasons, quote values) | Built |
| Staff + owner/staff roles | Staff page; first opener = owner; owner-only discounts/staff | Built |
| Products, Shop settings | Native Shopify admin (better) | Not needed |
| Orders, Payments to check | Native Shopify orders/payments | Not needed |
| Social posts planner | — | Not yet |
| Customer quote / visit pages, reminders, email sending | — | Next |

## Needs from the owner (once)
1. A free Shopify Partner account (partners.shopify.com), then create an app and install it on the store.
2. Hosting for the app (can be the existing Vercel account) and a Postgres database (Neon/Supabase).
3. The client ID/secret entered as environment variables (never pasted in chat).

## Running
`cd staff-app && npm install && npm test && npm run typecheck && npm run build`.
Deploy: set `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_APP_URL`, `SCOPES`, `DATABASE_URL`; run `prisma migrate deploy`.
