# One world, Dec 3 2026

Fixes for sections 1, 2.1 to 2.3, 4 and the small behaviour items of `docs/plans/2026-12-03-holistic-audit.md`. Prototype, story and fixture work only: no schema, migration, API handler or live-site code changed (the one shared display string is the placeholder help line in `src/emails/editable.ts`).

Captured from Storybook on :6011 (this branch): `raw/A-desktop/` (office, 1440) and `raw/C-ryan-375/` (team app as Ryan, 375). Compare `raw/A-desktop/001-office-ryan-1440-nav-home.jpg` with `raw/C-ryan-375/01-home.jpg`: both say Thursday, November 12, 10 visits, $1,090, Done $285, Ahead $805, Unpaid $95, Ryan 2 of 5 complete, Aaron 1 of 5 complete (seen on screen). A's run was cut short after 16 screens on its second pass for time; the images are from the first full run plus the second run's first 16.

## The one source

`src/lib/admin/fixtures/world.ts` holds today (`SAMPLE_TODAY`), the staff (`STAFF`), the customers (`WORLD_CLIENTS`) and every visit (`WORLD_VISITS`, length and price from `serviceFor` / `serviceCost`). The team app's fixture (`field-fixture.ts`) and the office's week (`walkthrough/week-visits.ts`, `world-customers.ts`) both read it. `src/lib/one-world.test.ts` fails when they stop agreeing (14 tests).

## Before and after, by item

| # | Before | After (seen on screen unless noted) |
|---|---|---|
| 1 | Office Wed Nov 18 (Reports Nov 12), team app Nov 12 | Both Thursday Nov 12; the office's fixture dates were all moved 6 days earlier together (so "8 days ago", "due", "Past due since" keep their distances) with weekdays recomputed. Home, Reports, Quotes read Nov 12 |
| 2 | Office had Ryan and Hannah (Hannah doing visits), signed in as "HG Hannah" | Ryan Garner (orange), Aaron Lee (navy), Hannah Garner (office only, no schedule label, on no calendar). Signed in as Ryan (RG). Settings People carries emails and 555 phones (not re-captured; covered by the test) |
| 3 | Team app's day was customers the office did not have | Same 10 visits in both (test compares customer, address, start, minutes, who, price). The team app's customers are in the office's Customers and Jobs; Needs action rows (late visit, undelivered text, snapshot rows) are the same in both. A customer page shows today's visit (Christopher Hayes: $95 unpaid) |
| 4 | Andrea: Season Pass 2026/2027 and an unscheduled repair | Andrea Dalton: 480 Briggs St, Erie, 8 zones, (970) 555-0123, Visa 4242, one paid repair Tue Nov 3, no pass (page seen). Pass showcase is Dale Whitaker's. The flow demo job (Schedule, Mark done, invoice) is now Ana Ruiz's. No shared phones or addresses (test) |
| 5 | Reports 0 past due, 16 quotes, 25 unscheduled, 11 passes | Reports reads the lists: 4 past due $530, 2 quotes $2,060, 3 unscheduled, 1 late, 1 pass (seen) |
| 6 | "Any time" on dated visits | Every dated visit has a start; the Any time lane is an empty thin line (the feature stays) |
| 7 | "We'll text you the time the day before" | Customer fixture message is the real `dateSetText` renderer |
| 8 | Repair 1 h and 2 h | All from the catalogue; the Schedule dialog title follows the service's catalogue minutes when none are passed |
| 9 | Dale $210, blowout $124 | Dale $240 (145 + 95), Reese's blowout $95; Lena's $230 valve job is a $145 repair |
| 10 | "Not billed yet" on a paid pass, May 3 2026, Fri Oct 14, spring turn-on in March | Dale's 2026 pass reads Paid in full with Tue Apr 28 / Mon Oct 12; Hal's turn-on invoice sent Apr 20 2025; weekday scan test over all fixtures; placeholder help line now "Fri, Nov 13". Not checked: the reminder "was due" line and turn-on description on INV-2026-0003 (that invoice fixture was not reworked) |
| 11 | Ryan double-booked 9:00 and 9:30 | None on the sample day (test) |
| 12 | Back link always "Schedule" | Names where you came from (Home, Activity, Schedule, Search, Messages) |
| 13 | One payment twice in Activity | One row |
| 14 | "11 of 160" when empty | 0 when empty; preview shows its placeholder |
| 15 | Tech Messages rows name only | Name and street for both roles |
| 16 | Sheet "Book a job" | "New job" |
| 17 | "Truck 2" in the change log | "Aaron working days" (display mapping in the walkthrough; the seed snapshot is untouched) |

## Not finished, or worth knowing

- Season Pass numbers: the office world still has TH-2027-0011 (Dale, sold Nov 2026) while the customer walk sells TH-2027-0001 in April 2027. Not changed (B is fixed).
- The snapshot's other 2027 passes (Needs action rows "Christian canceled TH-2027-0009", "task for pass TH-2027-0007", card rows) point at passes that are not in the office's Jobs list. Reports counts the Jobs list (1 pass), so it does not show 11.
- Hal's 2025 invoice still carries the number INV-2026-0003. Revenue this month ($3,245) is still the snapshot's.
- The standalone Schedule prototype stories keep their own frozen Nov 18 world (`design/schedule-standalone-world.ts`, Ryan and Hannah), not the one world. Order the day's story still has Any time stops on purpose (that is the feature).
- Phone-width office, Done vs Complete, what a tech sees, the Day step title and the repair length were not touched (waiting on the owner).
- A receipt toast in the flow still shows a first name I did not trace (the story test accepts any name).
- Tests: unit run 4575 pass, 2 fail: the known `expirePendingPasses` and a CheckoutFlow "activation fails" test (checkout code, not touched here; not re-run alone). Story tests for `_screens` all pass; `check:design` and `test:gate` pass.
