# Website and admin continuity audit (Dec 27 2026)

The question: when a service or a price changes in the admin, does the website follow?

**Correction.** The first version of this audit read the branch `repair-sixth-item`, which was 82 commits behind `main`. Most of what it reported had already been fixed on `main` (PRs 383, 386, 388, 389, 396). This version is checked against `main` at 3199b700.

Read: `src/lib/site/facts.ts`, `src/lib/catalogue/*`, `src/lib/services.ts`, `src/lib/season-pass.ts`, `src/lib/booking/services.ts`, every page in `src/app/(site)`, `src/components/sections`, `src/lib/seo.ts`, `nav.ts`, `city-data.ts`, `rachio-data.ts`, the `/pricing.md` and `/llms.txt` routes, and Jobber's live service list (through the Jobber connector).
Not read: the production database's `service` rows.

## What follows the admin today

One read, `loadSiteFacts`, feeds the whole marketing site from Settings, and a Settings save refreshes the site (`revalidateSiteFacts`).

| Fact | Where it follows Settings |
|---|---|
| Turn-on, tune-up and blowout price, included zones, per extra zone | every service page, `/pricing`, `/services`, `/season-pass`, the homepage FAQ, the six city pages, the JSON-LD |
| Repair hourly rate (`service.price_unit`) | the repair page, `/pricing`, `/services`, the homepage FAQ, city pages |
| Rachio installed prices | the hub, the five Rachio city pages, the savings calculator |
| `/pricing.md` and `/llms.txt` | served by routes that read the same facts |
| Company name, phone, email, address; the Google review count | the site, emails and texts |
| Price, length, what's included, where it is offered, bookable dates | the booking form, the Season Pass checkout, the account, the agent endpoint, New job |

## What still does not follow, most serious first

### 1. Jobber is a third price list, and it is what customers book against today
Book Online on the live site is still the Jobber embed. Jobber's live services disagree with the site:

| Service | Website and app | Jobber today |
|---|---|---|
| Inspection and tune-up | $145 up to 8 zones | default price $135; its text says $145 and "+$18 per zone" |
| Turn-on, extra zones | +$10 a zone | text says +$18 on the 1 to 8 and 13+ rows; the add-on item is $10 |
| Turn-on, 13 or more zones | $195 at 13 zones | $235 |
| Blowout, 13 or more zones | +$10 a zone | +$8 a zone |
| Rachio 16-zone | $420 | $425 |
| Repair labour | $145 an hour | "Sprinkler repair labor" $130 an hour; the assessment text says $145 |
| Water efficiency visit | $145, quoted | $75 assessment |
| Complete Plan | no discount on the Season Pass | $320 with "10% off all services" |

Nothing connects the two (`service.jobber_product_id` exists and nothing reads it). This is an owner decision and hand edits in Jobber, not code.

### 2. On the website, a service's name, "what's included" and on/off are still hand-typed
- **Name.** Renaming a service in Settings changes the admin. The website nav and page titles (`nav.ts`), the booking form's names (`PRESENTATION`) and job line names (`LINE_NAMES`) are separate typed lists.
- **What's included.** The booking form reads the row's text. Each service page writes its own.
- **Turned off.** A service removed in Settings leaves the booking form. Its page, nav link and sitemap entry stay, and `pricesOf` falls back to the code default, so the site keeps showing a price for it.
- **New service.** One added in Settings appears in the admin and nowhere on the website (no page, no nav entry; the booking form needs a `PRESENTATION` entry).

### 3. Prices still typed on pages
| Where | What |
|---|---|
| `/aeration`, `/book` | aeration $125 / $160. The aeration row has no price |
| 12 places | the install range "$3,000 to $6,000". A quoted service has no range field. It is still in the homepage band, the `/services` list and the `/pricing` card, which the Dec 16 rule says it should not be |
| `/terms` | cancellation fee "up to $75" |

### 4. Service towns are a database enum
The six towns are a Postgres enum, so adding a town is a migration, plus `CITY_DATA` for its page.

### 5. Season words do not follow the dates in Settings, by decision
PR 399 made them follow and was reverted (PR 400): live blowout dates changed the blowout page in November. `dates-stay-out.test.tsx` holds the wording still. Listed so nobody "fixes" it without the owner.

## Fixed with this audit
The repair JSON-LD printed the row's flat price with the words "per hour plus parts". It now reads the hourly rate the pages show (`src/lib/seo.ts`).

## Suggested order, if this becomes work (not started)
1. Decide which list wins against Jobber and bring the other into line by hand.
2. Aeration price and the install range onto their service rows; settle where the install range may appear.
3. One service identity for the website: nav, page presence and "what's included" read from the row, and a service turned off drops off the site.
