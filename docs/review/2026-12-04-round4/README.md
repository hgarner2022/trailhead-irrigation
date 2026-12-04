# Round 4, Dec 4 2026

Prototype, story, fixture and display-component work only (no schema, migration, API handler, database, `/terms` or `src/app/(site)` change). Captured from Storybook on :6014 of this branch. Before: `raw/` and `tables-before.md` (A 149 screens, B 168 + 168, C 35/35/34/34). After: `after/raw/` and `after/tables-after.md` (A 150, A phone 8, B 168 + 168, C as before). The machine cross-check tables (people, time words, state words, money against the catalogue, totals, dates and weekdays, nav labels, measurements) are in those two files. Scripts: `scripts/audit/` (`walk-a.mjs` now sweeps every record of every list, Edit dialog, drag, mark complete; `shot*.mjs`, `item3.mjs`, `marketing-compare.mjs`, `word-counts.mjs` are new).

Caveats on the before capture: I edited code while it ran, so some A screens late in the run already had fixes (the console errors it shows, `INVOICES is not defined`, were from that, not real). The after A capture was taken before the last two fixes (a paid job reading its own method and day, Skip a visit); those were checked by unit test and by reading Ivy Lund's, Reese Holloway's and Nick Larson's job pages on screen, not re-captured. The disk filled during the end of the run, so the final A re-capture and the full dead-control pass were not finished.

## Part 1

| # | What | Verdict | Image |
|---|---|---|---|
| 1 | "Day and time": booking form (heading, "Step 4 of 7", Review row) and Season Pass checkout, at 375 and 1280 | Right everywhere seen. Heading, counter and Review row all say Day and time. | `part1/customer-booking-form--day-phone-375.png`, `...day-laptop-1280.png`, `...confirm-phone-375.png`, `...confirm-laptop-1280.png`, `part1/screens-checkout--phone-days-375.png`, `...--days-1280.png` (full-page shots draw the sticky bar mid-page; that is the capture) |
| 2 | Office quote page, scrolled to the bottom at 375, 768, 1024 | Fine. The last card and, on the phone quote, the Add a line / Total row are fully above the pinned bar. | `part1/admin-quotes--ready-to-send-bottom-768.png`, `...-375.png`, `part1/admin-tech-view-quote-in-the-field--draft-ready-bottom-375.png` |
| 3 | Receipt pages and Send a message dialogs for different customers | BUG FOUND AND FIXED. Every receipt (page, text, email) said "Paid by Andrea Dalton, 480 Briggs St, Apr 14 2027, R-PAY_P1, Repair $145" whichever customer it was. Now the receipt reads that customer's payment row (name, street, service, amount, day, receipt number, no repair checklist on a Season Pass). Seen after the fix for Dale Whitaker (Season Pass 2026, $115 then, see item 8), Sam Ortiz, Dana Cho and Andrea. The dialogs name Dale, Sam, Dana, Andrea. | `part1/item3-receipt-dale.png`, `-sam.png`, `-dana.png`, `item3-msg-dana.png`, `item3-msg-dale.png` |
| 4 | Marketing buttons at 375, branch against `origin/main` | Sizes and positions identical: Call 147x48, Book Online 183.9x48 in the sticky bar, hero and CTAStrip buttons 48 high, Sign in 56x44, same on both. One difference: the Button's keyboard focus ring is `ring-ring ring-offset-2` here and `ring-primary/50` on main. That is the earlier accessibility change (tokens.css says the old ring was 1.75:1), not the 44 px rule; I left it and flag it. `origin/main` is at PR 113, far behind this branch, so this is a comparison with an old main. | `part1/marketing-side-by-side-top.jpg`, `...-cta.jpg`, `marketing-compare.json` |

## Part 2

| # | What | Result |
|---|---|---|
| 5 | Seasons | Hal Reed's spring turn-on is done Thu Apr 16, invoiced Apr 20, due May 4, on his job page, customer page and invoice (his job page had been a canned repair with INV-2026-0001, Oct 28 and Nov 11). Ivy's and Gus's old jobs carry their real days (2024, 2023, with the year). New test scans the world: visits, week visits, done days and invoices, turn-on Apr 15 to May 31, blowout Sep to Nov, invoice sent on or after its visit. Seen: Hal's job page. |
| 6 | Tech on a customer page | Consent card shows Email / Text and Contact by as read-only facts for a tech; Ryan keeps the switches and the select. Also removed: Edit on Property on a tech's stop page, "N invoices out" on a tech's Jobs list. Seen: tech stop page no longer has Edit (after capture text); the customer page switches were changed in code and the stories, the tech customer page was not re-looked at after the change. |
| 7 | Component fixtures with Any time on dated visits | The three Any time visits in the calendar fixtures now have real starts; the lane has nothing in it. The Chips and Numbered chip stories of TimeBlock are gone. The AnytimeStrip primitive and its story stay (the design gate wants a story); its story now builds its chips by taking the start off three blocks. Left: removing the lane code from TimeGrid and TimeGridPhone. |
| 8 | Tiles against jobs | Christopher Bishop: the team app made his blowout a Season Pass 2026, the office has no pass; his visit is now a plain blowout (two field tests updated; no stop of the sample day is a pass any more, so "Charge the card as agreed" is no longer on screen in the app, only in a unit test). New whole-world test: next visit, unpaid sum, Season Pass, job count agree between the Customers list, the customer page and the Jobs rows. Found by it: Nick Larson's Next tile said Nov 11 (late) while the list said Today; the list now reads the tile. Dale Whitaker: Property said 8 zones (pass and jobs say 6), pass $210 with a $95 and a $115 payment on Apr 14 and Oct 14, while the Jobs list and pass page said $240, $145 on Apr 28 and $95 on Oct 12; now one story, and the pass page total says Paid in full instead of Not billed yet over paid visits. |
| 9 | Home "Ahead" tile, job flow "Today" step | Left, as told. |

## Part 3: findings

Found 16 (14 real and fixed, 1 harness false positives, 1 unresolved), plus the items under Left. "Seen" means I looked at it on screen; the rest are unit-tested.

| # | Screen | What was wrong | Status |
|---|---|---|---|
| 1 | A customer receipt, message email/text | Every customer's receipt was Andrea's | Fixed, seen |
| 2 | A job pages (Marcus, Joe, Reese, Lena, Greg, Ana, Hal) | Invoice sent/due days and amount were the canned Oct 28 / Nov 11 / $145, disagreeing with the invoice page and Jobs list (Reese $145 under a $95 job) | Fixed, seen for Reese and Hal, tested for all |
| 3 | A Hal Reed job | Repair line, Oct 28 visit, wrong invoice | Fixed, seen |
| 4 | A Ivy, Gus jobs | Done "Today, Thu Nov 12" for 2024 and 2023 jobs | Fixed, seen for Ivy |
| 5 | A job pages' messages | Blowout and turn-on jobs billed as "your repair" | Fixed, tested |
| 6 | A job pages' messages and notes | Canned "Wed, Nov 18", "Thu, Nov 12" instead of the job's day | Fixed, tested |
| 7 | A Nick Larson late job | Notice "was Tue, Nov 10" over a Wed Nov 11 visit | Fixed, tested |
| 8 | A paid job pages | Every paid job read Venmo @andrea-d, Nov 12, whatever the list said (Ivy: list Paid, check) | Fixed, seen for Ivy, tested |
| 9 | A Customers list and Nick Larson | Next tile Nov 11, list Today | Fixed, tested |
| 10 | A Dale Whitaker customer page | Zones, pass total, payment amounts and days disagreed with his pass and Jobs | Fixed, tested (page not re-captured after) |
| 11 | A Season Pass 2026 job | Total tile "Not billed yet" over Paid visits; Skip a visit on a finished pass | Fixed, seen |
| 12 | C tech stop, C tech Jobs, customer page | Edit on Property, "invoices out", marketing switches for a tech | Fixed (first two seen in after capture text) |
| 13 | C Christopher Bishop | Season Pass 2026 on his stop, none in the office | Fixed, tested |
| 14 | Component fixtures | Any time on dated visits | Fixed |
| 15 | Harness | Washed-out calendar blocks, empty People menu in captures, "Today" / "By job" / Export / checklist, Call, Text flagged dead | Not product: capture ran 450 ms after navigation (now 1300 ms); I pressed the People menu, Export (it downloads), the checkboxes, Call and Text by hand and each acts; the selected tab and current page links are the only real "does nothing" |
| 16 | A Home Needs action buttons (Open visit, Open customer, Mark complete, Retry, Send card link) | Flagged dead in the after dead pass | Not resolved: my last hand check could not find the buttons on Home (selector or the rows were not there), so I do not know if they are false positives. Left. |

Counts of stale words (screens containing them, before / after, `word-counts.mjs`): Skip a visit on a finished pass 1 / 0; Not billed yet 25 / 22 (the rest are open jobs, correct); Any time 3 / 3 to 4, all on a job with no day; Delete job, Mark done, truck, window wording, Paid by Andrea, INV-2026-0001: 0 / 0 (Paid by Andrea was 0 in the sweep, the Dale receipt came through the receipt link). `@andrea-d` 11 / 11 on A is the before capture of the paid-job fix, which came after the after capture.

Measurements (before / after): small targets under 44 on phones 0 / 0 in A phone, B, C; clipped text on A desktop 121 (all message previews, ellipsis by design); console errors 8 (my mid-capture edits) / 0.

## Left, and why

- Repair length (1 h in the description, 2 h in the catalogue) and B's invoice line "One hour on site, parts at cost." (Hannah's call, no new words made).
- Dead-control pass for A is partial: Home, Schedule, Customers, Requests, Quotes, Jobs, Invoices screens were pressed (after/raw/A-desktop/dead-*.partial.json, 326 controls), not the records, New job, New quote, Settings entries. C Ryan 375 pressed only 4 controls (the page was not ready); C tech 124; B phone/desktop dead passes did not finish. So "every control pressed" is not true.
- Views not looked at: most of A desktop sweep pages (I viewed about 12 of 75 contact sheets), about 6 of 28 B sheets, 3 of the C sheets; C 320 by measurement only; A phone by text and bars count (one tab bar, bars.json).
- The AnytimeStrip lane code; the Reports "Revenue this month $690" not reconciled to payments.
- Known noise: `expirePendingPasses` fails on base.

## Tests

tsc, `check:design` and `test:gate` (82) pass. Unit and story results are in the PR description.
