# Home page audit and tidy-up

Goal of the home page: get a free visit booked. Everything on it either helps that or is removed.

## Decisions (Dec 2026)

| Decision | Result |
|---|---|
| Primary CTA | "Book a free visit", scrolls to the form on the home page (`#booking`) |
| Secondary CTA | "Call 07396 984948" |
| Phone number | Kept in the announcement bar, hero and footer. Removed from the header nav, trust strip and form side card |
| Header nav | Range, Book a free visit (new menu `true-fit-nav`; the old `true-fit-main` menu is untouched) |
| Look tiles | Removed from the home page. The range row is the one product showcase |
| Trust strip | Three claims, no phone |
| "Honest, simple quotes" | Now the side note beside the form, with no generated image |
| Hero | One placeholder panel "Photo of a finished job to come" until real photos are added |
| Form | Name, phone, postcode, what needs doing, preferred day and time (optional), consent |

Moved to the callback: address, start timing, type of flooring, rooms, preferred contact method, email.

## Checks run

- theme-check: no offenses in the `tf-*` files (remaining warnings are in stock Dawn files).
- Browser tests of the form and home sections (Playwright against a local render): 43 of 44 pass. The one failure is the local render not applying schema defaults for the side note; the Shopify preview shows it.
- axe-core on the local render at 390px and 1440px: only landmark and heading findings caused by the render having no header or `<main>`; the real theme has both.
- Contrast computed from the colour tokens: all text and field borders pass AA; inactive carousel dots raised from 1.8:1 to 3.9:1.

## Not verified

- Lighthouse and axe against the real storefront (it is password protected).
- A real enquiry submission through Shopify's contact form with no email address.
- The five-second test with three people.

## Needed from the owner

Real job photos with customer permission, wording for the service and guarantee, product list with prices and stock, enquiry data and old-site analytics, and confirmation of the claims (free visit, quoted on the day, 50% deposit, itemised quotes and VAT wording, phone number, email address).

## Update: compact, not bare

"Tidy" means a shorter page with the same content, not less content. The restored layout keeps the room images, look tiles, quotes image and contact cards, and cuts length instead:

- Trust strip: three claims in one row.
- Browse by look: three small tiles across on phones, six in one row on desktop.
- Our range: one swipeable row (all eight products) instead of a grid.
- Booking form: tighter spacing, name, phone and postcode in one row on desktop.
- Contact cards (call, email, Instagram, Facebook) above a footer in the brand brown, with bold headings, a short description, contact and information columns, social icons and a copyright line.

Page height at 1440px: about 4,260px down to about 3,170px. At 390px: about 5,020px down to about 3,860px.
