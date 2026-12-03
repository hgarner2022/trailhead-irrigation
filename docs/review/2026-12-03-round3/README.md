# Fix round 3, Dec 3 2026

Prototype, story, fixture and display-component work (no schema, migration, API handler, database, `/terms` or `src/app/(site)` change). Captured from Storybook on :6013 of this branch; raw screens and measurements in `raw/<group>/`, the machine cross-checks in `evidence.md` (sections 3 and 6 regenerated). The capture scripts are in `scripts/audit/` (`walk-a-phone.mjs` is new; `walk-c.mjs`, `dead-bc.mjs` and `nav-labels.mjs` follow the new words).

## Proof tables (text of every captured screen)

| group | screens | "Done" | Mark done / Not done / Undo done | "Ahead" | Delete job | Any time | Order the day / Reorder | "Complete" |
|---|---|---|---|---|---|---|---|---|
| A desktop | 46 | 0 | 0 | 1 screen (the Home money tile) | 0 | 0 | 0 | 21 |
| A phone (now the team app) | 12 | 0 | 0 | 1 screen (the tile) | 0 | 0 | 0 | 3 |
| B phone (customer) | 168 | 7 (customer words, kept) | 0 | 0 | 0 | 0 | 0 | 4 |
| C Ryan 375 | 35 | 1 (the People menu's own "Done" close button) | 0 | 4 screens (the tile) | 0 | 0 | 0 | 11 |
| C tech 375 | 34 | 0 | 0 | 0 | 0 | 0 | 0 | 12 |

Nav (`raw/*/nav.json`): A desktop sidebar unchanged. A phone, C Ryan and C tech all read one tab bar: Home, Schedule, Search, Messages (More at top left: Notifications, Sign out). No "Ryan, your own visits" strip anywhere.

Measured targets under 44 px on phones: A desktop 0, A phone 0, C Ryan 0, C tech 0, B phone 1 (the "Fall blowout" heading link on Home, 43 px; fixed after the capture with `min-h-11`, not re-captured).

## Items

1. One phone app: done. The office walk at a phone width (and the Desktop/Phone switch's 375 frame) opens the team app as Ryan (admin) or Aaron (tech) on Home, one tab bar. Seen: `item1-ryan-phone-home.jpg`, `raw/A-phone/` (Home, Schedule, Search, Messages for both). Removed the three phone stories of the office walk (Phone, From requests phone, Schedule phone). Kept, because the live admin pages import them: `AdminTabBar`, `MoreMenu`, `AdminShell` and their component stories.
2. Complete, not Done, on team screens: done in code, tests, stories, `eventWords`, the audit scripts, CLAUDE.md and DESIGN.md. Seen: tile "Complete $285" in `item1-ryan-phone-home.jpg`; the word counts above. The customer side, emails and texts are untouched. Generic dialog-close buttons that say "Done" (People menu, API key, customer sheets) are kept.
3. One set of state words: done. The team app's Ahead card pill and Today pill read Scheduled (seen: Scheduled pill on the card in `item13-ryan-home-375.png`), the People filter chip says Scheduled. Not done: the Home money tile is still called "Ahead" (it is a money figure, not a pill), and the standalone job-flow strip step "Today" was not renamed.
4. What a tech sees: done. A tech's customer page has no Unpaid or Card on file tile, no Billing, no Edit (Contact or Property), no Collect payment, no card link, and no invoice page. Seen: `item4-tech-customer-page.jpg`. Gate code, access note and contact phone follow the existing `gateYard` rule, unchanged. Home money totals and People were already Ryan only.
5. "Day and time": done in the booking form (step heading, Review row) and the Season Pass checkout step; counters and tests follow. Not seen on screen (unit and story assertions only).
6. Delete job: done, removed from every More menu and fixture; the stories "Deletable" and "Not deletable" became "Cancel, never delete". Zero "Delete job" in every captured screen.
7. Order the day retired: done. Reorder stops button, dialog, plan code, its tests and stories, "Peek beside an Any time chip" and the Any time lane (drawn only when something is in it) are gone. `one-world.test.ts` asserts no dated visit is Any time in the world, the office week, the walk's calendar and every team-app stop. The server's `orderDay` (live engine) is untouched. Zero "Any time" in the captured screens. Not done: block-level component fixtures (`scheduler-calendar-fixtures.ts`, TimeGrid stories) still carry Any time blocks for the TimeGrid component's own stories.
8. Pass-canceled Home row: no remnant found, nothing to do.
9. Repair length: not touched.
10. Small targets on B phone: done except one found by the re-capture (fixed afterwards, not re-seen). The Tips and offers switch row is now a label, the whole 56 px row; the sentence links (Text Ryan, call Ryan on the old quote link) became the two outline buttons Text Ryan and Call Ryan; the phone number in the address dead end is a 44 px link; "Pick another day and time", Add July inspection and Cancel my pass were 40 px dialog triggers and are 44 now (the `app-btn` rule below). B phone: 12 before, 1 after.
11. Quote page last row under the pinned bar: partly. The B quote page has no pinned bar. On the office quote page in the team app (`item11-quote-page-before-padding.jpg`, a full-page capture) the Add a line / Total row sits right above the sticky action bar; record pages now get 4 rem of bottom padding below the card when they have a bar (`max-lg:pb-16`). Not re-captured, so not confirmed on screen.
12. C at 320, Search and Messages placeholders: no change needed. Measured text 165 px in 182 px; seen in `item12-search-320.png` and `item12-messages-320.png`.
13. Ryan's Home first People row: done at 375x812 (the map is `clamp(12rem, 100svh - 37rem, 16.5rem)` tall, so Ryan Garner's row is whole above the bar; the second row is under the fade, as a scroller has). At 320x568 the People section cannot fit above the bar with a map; it starts below the fold and nothing is half under the fade at scroll top. Seen: `item13-ryan-home-375.png`, `item13-ryan-home-320.png`.
14. "Andrea" in the receipt page and message dialog: done in code (the walk names the customer of the open record, or of the last record it came through; the crumb "Andrea's receipt" too). Not seen on screen.
15. Button 44 px and marketing: the round-2 `max-md:min-h-11` on the shared Button also changed marketing buttons. Moved out: the Button has no min-h class; it carries an `app-btn` class and the 44 px rule lives in `src/app/app.css` and `.storybook/storybook.css`, so the marketing bundle never has it. Not looked at in a browser; checked by reading (marketing's CSS never contains the rule).

## Tests
Unit: 4573 pass, 1 fail (the known `expirePendingPasses`). Stories: all touched groups pass; one Schedule drag story failed once under load and passes alone. `check:design`, `test:gate` (82) and `tsc` pass. The marketing-surface check for item 15 was by reading only.
