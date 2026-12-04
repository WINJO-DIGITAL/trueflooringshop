# Quote, text link and deposit flow: design decision

> **Update 2026-12-04:** the owner is keeping the old website (Vercel + Supabase + Stripe) as the real system and
> built the Shopify site as an experiment. So: **the old app, its database and its Stripe setup are not being
> changed**, and the gaps listed below are for the old app's owner to schedule if they ever go live with it. The
> Shopify build applies only the layout recommendations (see LAYOUT-ANALYSIS.md). Everything below is retained as
> the analysis that led to that decision.


Evidence base (read directly, 2026-12-04): Supabase project `true-fit-flooring-demo` (schema and row counts),
Vercel project `true-fit-flooring`, and source repo `WINJO-DIGITAL/true-fit-flooring` (commit f419934), plus
Stripe's own docs.

## What already exists in the old app (not a summary: from its code)
* Quote builder with line items, versions, VAT, expiry, `deposit_bps` (default 5000 = 50%), a held fitting date
  (`fit_date`, `fit_hold_until`, `slot_confirmed_at`), a customer page at `/quote/<token>`, receipts by email.
* Stripe Checkout over `fetch`: **deposit = card only; full = card + Klarna + Clearpay** (falls back to fewer
  methods if the amount is outside a method's limits). This already matches your two-button rule.
* Webhook with HMAC signature and 5-minute tolerance; it re-fetches the session from Stripe before settling.
* Texts: **no SMS provider**. A text is stored; staff open it pre-filled in their own Messages app (tap 1) and
  confirm it was sent (tap 2).
* **Data: every table is empty except `businesses` (1 row).** There are no real quotes to inspect. The business
  row has empty payment terms, warranty notes, assumptions and exclusions.

## Options
| | (a) Shopify draft orders + payment terms | (b) Existing Vercel + Supabase + Stripe | (c) Hybrid (recommended) |
|---|---|---|---|
| Quote link by text | Shopify emails invoices; no SMS link | Yes (two-tap text) | Yes |
| 50% deposit / 100% for BNPL | Deposit terms exist on draft orders; **not verified on this trial plan**; BNPL availability for UK Shopify Payments **not verified** | Built | Built |
| Fitting slot hold | None | Built | Built |
| Effort | Re-model quotes in Shopify | Fix gaps below | Fix gaps + bridge |
| Risk | Unverified plan features | Gaps below | Same, plus bridge |

**Recommendation: (c).** Shopify is the public storefront (done). The existing app stays the system for quotes,
slot holds and payments, because it already implements the flow and holds no live data, so changes cost nothing to
migrate. The bridge is: Shopify's booking form emails the owner (as now); the owner turns it into an enquiry in the
app (a later step can POST the form to the app). Quote links live on the app's domain until a custom domain is set.

**What (c) cannot do:** automatic SMS (it is two-tap unless a provider is added), a single login/system, Shopify
order records for deposits, or pre-filling quotes from the Shopify form without the later bridge step.

## Gaps against your rules (found in the code; none fixed yet)
1. **No Stripe idempotency keys** on any POST.
2. **Double click** inserts two pending payments and two Checkout sessions. Each settles idempotently on its own
   payment row, but two different sessions could both be paid (double deposit). Needs one open payment per
   quote and plan.
3. **Redirect settles payment** (`confirmQuotePayment`). It re-reads Stripe, so it is safe in effect, but your rule
   is webhook-only: make the redirect page read-only.
4. **Webhook events are not recorded by event id**; replay safety rests on the payment row status. Add an events
   table so the replay test is provable. `payment_intent.payment_failed` is not handled.
5. **Late webhook / slot:** the hold is checked only when payment starts, not when it settles; Klarna/Clearpay allow
   up to 3 hours, so a payment can land after the hold lapsed. No uniqueness check on `fit_date` was found.
6. **Links** are unguessable random bearer tokens stored server-side (not HMAC-signed), with quote expiry. Becoming
   `accepted` after payment blocks a second deposit. What happens to a link when a sent quote is revised: **not yet verified**.
7. **Texting consent:** the enquiry stores `consent_at` for "use details to reply, arrange a visit and prepare a
   quote" but not an explicit text-message consent.
8. If Klarna/Clearpay is unavailable the app silently offers card only on "pay in full": the page must say why.

## Klarna and Clearpay limits (Stripe docs, fetched 2026-12-04)
* **Klarna, UK:** pay in full 0 to 4,000 GBP; pay later 1 to 8,000 GBP; pay in 3 1 to 8,000 GBP; financing up to 8,000 GBP (min 60/120/360 by term).
* **Clearpay, UK:** **not confirmed.** Stripe's page showed only the US and Australia ranges in the fetched copy. Check in the Stripe Dashboard (Settings > Payment methods) before relying on it. Stripe's Clearpay terms also list "pre-orders" as a prohibited category; whether paying in full for a future fitting counts is a question for Stripe/Clearpay.

## Security finding (act on this regardless)
Supabase's advisor reports **Row Level Security disabled on all 24 public tables**, including `user`, `session` and
`account`. Anyone holding the project's anon key could read or change them. Whether the anon key is reachable
depends on how the app connects (not verified). Fix is `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on each, but
it blocks anon access, so it needs your decision before being run; nothing was changed.

## Legal items for you to confirm
* **14-day cancellation:** a contract agreed at the customer's home or following an off-premises visit usually
  carries a 14-day cancellation right (Consumer Contracts Regulations 2013). Decide the deposit refund terms and
  whether work starts inside that window (a waiver must be explicit and a proportionate charge may apply).
* **PECR / UK GDPR for texting:** a quote text sent to someone who asked for a quote is a service message, but record
  an explicit contact-by-text consent and lawful basis, and give an opt-out.
* **Privacy policy:** currently describes the old app; must name Shopify, the app host (Vercel), the database
  (Supabase), Stripe and text handling, state a retention period and add the business address.
* **Payment terms text** on quotes is empty and must come from the business.
* This is a checklist for a solicitor or trade body to confirm, not legal advice.

## Approval needed before building
1. Approve option (c).
2. Provide Stripe **test-mode** keys and webhook secret (I will request them through the secure form, never chat).
3. Keep two-tap texts, or approve adding an SMS provider (needs an account and consent wording).
4. Provide the business's payment terms, warranty, assumptions, exclusions and refund wording.
5. Approve fixing the gaps above in a branch of `WINJO-DIGITAL/true-fit-flooring` (no changes to the live app until
   you approve), and decide on enabling RLS.
