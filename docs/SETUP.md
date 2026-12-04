# True Fit Flooring: Shopify setup guide

The theme in `theme/` is Shopify's open-source **Dawn** theme (MIT) with a True Fit Flooring brand layer. This
guide covers installing it and the store configuration that lives in the Shopify admin rather than in code.

**Status:** the theme was linted and browser-tested locally, then uploaded as an **unpublished** theme ("True Fit
Flooring") to the connected store, where the content below was loaded from the live site
(https://true-fit-flooring.vercel.app): 3 metafield definitions, 8 products, the `range` collection, the `book` page
and a `true-fit-main` menu (the theme header uses it; the store's own `main-menu` is untouched). The theme has not been
published. The privacy policy could not be set by the connector (missing `write_legal_policies` scope): paste
`shopify-setup/privacy-policy.html` in Settings > Policies.

## 1. Preview and install the theme

Requires Node.js 18+ and the [Shopify CLI](https://shopify.dev/docs/api/shopify-cli).

```bash
npm i -g @shopify/cli@latest
cd theme
shopify theme check                                   # lint
shopify theme dev --store <store>.myshopify.com       # live preview, hot reload
shopify theme push --store <store>.myshopify.com --unpublished --theme "True Fit Flooring"
```

Then open Online Store > Themes, preview the uploaded theme, and click **Publish** when ready. Alternatively zip the
contents of `theme/` and use Add theme > Upload zip file.

## 2. Store configuration (do these in order)

| # | Task | Where | Notes |
|---|------|-------|-------|
| 1 | Create metafield definitions | Settings > Custom data > Products, or run `shopify-setup/metafields-and-collection.graphql` steps 1a-1c | `custom.flooring_format`, `custom.colour_tone`, `custom.short_description`, all "Single line text". **Must exist before the CSV import**. |
| 2 | Import the eight products | Products > Import > `shopify-setup/products.csv` | Images are fetched from `true-fit-flooring.vercel.app/looks/`, so import while that site is still live. See "Products cannot be bought" below. |
| 3 | Create the `range` collection | Products > Collections > Create collection, **Automated**, condition *Product tag is equal to* `range`; title **Our Range**; handle `range` | Description text is in `shopify-setup/metafields-and-collection.graphql`. Or run step 2 of that file. |
| 4 | Create the booking page | Online Store > Pages > Add page | Title **Book An Appointment**, handle `book`, theme template **page.book**. Leave the content empty (the form is the template). |
| 5 | Main menu | Online Store > Navigation > Main menu | Range `/collections/range`; Book An Appointment `/pages/book`; Privacy Policy `/policies/privacy-policy`; Call 07396 984948 `tel:07396984948`. |
| 6 | Privacy policy | Settings > Policies > Privacy policy | Paste `shopify-setup/privacy-policy.html` **after** completing section 4 below. |
| 7 | Contact email | Settings > Notifications > Sender email, and Settings > General > Store contact email | Enquiries are delivered to the **store contact email**. Set this to the address that should receive them (the existing site lists Truefitflooring@proton.me). Send yourself a test enquiry. |
| 8 | Home page SEO | Online Store > Preferences | Set the home page title and meta description. |
| 9 | Facebook | Theme editor > Theme settings > Social media | Paste the Facebook URL. No URL was discoverable on the existing site (it showed the name only), so none was invented. The icon appears automatically once set. |
| 10 | Staff sign-in | Theme settings > True Fit Flooring | Pre-set to `https://true-fit-flooring.vercel.app/login`, the link the existing site's footer uses. Verify it is the right login, change it if the admin moves, or clear it to hide the link. |
| 11 | Products on the Online Store channel | Each product > Sales channels | The CSV publishes them; confirm. |

Optional logo/favicon upload: the bundled `logo.jpg` and `mark.jpg` are used automatically. Uploading a logo in
Theme settings > Logo overrides the bundled one.

## 3. Theme architecture

* **Base:** Dawn, with its sections, snippets, cart and checkout left intact.
* **New sections** (all editable in the theme editor, with bundled images as defaults): `tf-hero`, `tf-steps`
  (blocks = steps), `tf-image-text`, `tf-booking-form`.
* **Reused Dawn sections:** `featured-collection` (homepage range grid), `main-collection-*`, `main-product`.
* **New product blocks** (in `main-product`): *Flooring format and tone* and *Book a visit button*.
* **New footer blocks:** *True Fit contact details* and *True Fit legal links*.
* **New snippets:** `tf-head` (self-hosted Outfit/Fraunces fonts + brand CSS), `tf-image`, `tf-card-meta`,
  `tf-logo-fallback`.
* **Templates:** `index.json`, `collection.json`, `product.json` rewritten; `page.book.json` added.
* **Settings:** Theme settings > *True Fit Flooring* (phone, email, staff sign-in URL, show cart icon, show prices).
  Brand colours are Dawn colour schemes 1-5.
* **Edits to Dawn files** (small, search for `tf-`): `layout/theme.liquid`, `sections/header.liquid` (logo fallback),
  `sections/footer.liquid`, `sections/main-product.liquid`, `snippets/card-product.liquid`.

## 4. Privacy policy: manual review required

The live policy at https://true-fit-flooring.vercel.app/privacy was transferred word for word into
`shopify-setup/privacy-policy.html`. **It describes the old Vercel-hosted app, so it is not yet accurate for a
Shopify store.** Nothing was rewritten or invented. Before publishing, the business must review:

* **Business address**: not in the source policy. Add it ("Who we are"). Required for UK GDPR transparency.
* **Retention period**: the source says only "as long as needed". Choose and state an appropriate period for
  enquiries and for work records. A six-year period is common for accounting records but is not automatically right
  for every enquiry.
* "up to three photos", "the appointment time you choose", "send reminders", "visit, quote and note links" and
  "Private links": the Shopify form has no photo upload, appointment picker or private quote links.
* "payment is taken by Stripe": Shopify Payments or the gateway you actually use.
* "hosting provider" / "our database": Shopify hosts the site and stores enquiries (the store contact email).
* "Browser storage" and "we do not use analytics tools": Shopify sets its own cookies; check Customer privacy
  settings and any apps/pixels.
* "Staff sign-in uses a cookie": still true only if the staff login stays on the old site.
* The "Last updated" date.

## 5. Payments and deposits

**What the theme does:** nothing payment-related. Flooring is quoted after a visit, so product pages have a
**Book a visit** button, not Add to cart. No payment code or credentials exist in the theme.

**Products cannot be bought.** Shopify needs a price, so the CSV sets £0.00 with tracked inventory at 0 and
"deny" oversell, which prevents anyone adding a free item to a cart. Consequences: cards show no price (setting
*Show product prices* is off) and "Sold out" badges are hidden by CSS. Structured data (JSON-LD) for these
products will report them as out of stock. Do not turn on prices or stock without reviewing this.

**Deposit workflow: recommended approach (to be confirmed by the business against its plan):**

1. Customer enquires via the form; you visit, measure and quote.
2. Create a **draft order** in Shopify admin with the quote as line items/custom items.
3. Set **payment terms** on the draft order with a **deposit of 50%** and the balance due on fulfilment/after
   fitting. Shopify's Admin API exposes this as a draft-order deposit percentage; note the percentage applies to the
   subtotal (before shipping and tax), and confirm availability of payment terms and deposits on your Shopify plan.
4. Send the invoice. The customer pays the deposit from the invoice link; you collect the balance after fitting via
   the order's payment request.

**Klarna and Clearpay:** do not assume they can be used for a deposit. Buy-now-pay-later methods pay the merchant
the full amount, so the existing rule (BNPL customers pay in full) must be handled by issuing those customers a
**full-amount** draft order invoice with no deposit terms, and by confirming Klarna/Clearpay are enabled in your
Shopify payments settings. The "How it works" copy states this rule; it does not claim BNPL supports deposits.

**App dependency:** none is required for the above. If the native draft-order approach does not meet the business
need on its plan, a deposits or invoicing app could be added; none is included or assumed, and the theme works
independently of it.

## 6. Limitations

* **Contact form delivery:** Shopify's contact form emails the store contact email. The email subject cannot be customised
  in a theme: enquiries are identified by the hidden field `Enquiry type: True Fit Flooring booking enquiry` in the
  email body. Shopify applies its own spam protection.
* **No booking calendar, SMS or automatic confirmation:** the form sends an enquiry; the business calls to confirm.
  The previous site's slot picker and photo upload are not reproduced.
* **Validation:** the detailed checks (required fields, UK phone/postcode, 10-character description, consent) run in
  the browser, so a failed check never reloads the page and keeps everything typed. Shopify's own server-side check
  is much lighter (it requires a valid email), and after a failed *server-side* submission only some fields are
  guaranteed to be repopulated; the template tries to refill all of them, but this was not verified on a live store.
* **Facebook** link and **Staff Sign-In** URL are theme settings (see section 2).
* **Cart icon** is hidden by default (Theme settings > True Fit Flooring > Show cart icon).
