# Fix round 2, Dec 3 2026

Prototype, story, fixture and display-component work only (no schema, migration, API handler, database or `/terms` change). Captured from Storybook on :6012 of this branch. Raw screens and measurements are in `raw/<group>/` (`screens.json` per group).

## Measurements, regenerated (same capture scripts, `scripts/audit/`)

Method change (stated, not hidden): the first audit's measure counted the contents of closed `<details>` (they have a box but are not on screen) and counted a checkbox's 16 px box instead of its 44 px label row, and an sr-only file input as clipped text. `scripts/audit/lib.mjs` now skips what is not rendered, measures a box in a label by its label, and allows 0.5 px of sub-pixel rounding. The "after" numbers are therefore not all comparable one to one with the "audit" column; the buttons, links, calendar cells, pins and the Details/Reschedule/Cancel/dialog-close controls were really changed.

| group | screens | targets < 44 (audit, now) | clipped (audit, now) | no name (audit, now) | empty headings (audit, now) | overflow elements (audit, now) |
|---|---|---|---|---|---|---|
| A desktop | 47 | 0, 0 | 25, 21 | 12, 0 | 0, 0 | 46, 68 |
| B phone | 158 | 256, 12 | 16, 0 | 0, 0 | 0, 0 | 98, 132 |
| C Ryan 375 | 35 | 25, 0 | 9, 0 | 29, 0 | 8, 0 | 47, 45 |
| C tech 375 | 34 | 24, 0 | 11, 0 | 40, 0 | 11, 0 | 52, 44 |
| C Ryan 320 | 35 | 48, 0 | 9, 0 | 29, 0 | 8, 0 | 51, 45 |
| C tech 320 | 34 | 47, 0 | 11, 0 | 40, 0 | 11, 0 | 54, 42 |

About "overflow": `document.documentElement.scrollWidth` equals the viewport on C Home for both roles (nothing scrolls the page sideways). The remaining counts are the swipe row of visit cards (it peeks by design), the map's time labels, and the pass card's decorative layers, all inside clipped boxes. A desktop "clipped" is unchanged work (not in this round's scope). A desktop's overflow and clipped numbers moved only because the Home map now has labelled pins.

## Items

1. Invoice INV-2026-0003 (Hal Reed's spring turn-on): done. Sent Apr 20 2026, due May 4 2026 (in season, number year = sent year); the line carries the turn-on's own description; every reminder, message and history line is written from the invoice's own due date (`walkthrough/invoice-words.ts`). Tested in `src/lib/one-world-round2.test.ts` for every invoice. Not re-captured as an image.
2. Season Pass number: done. The pass bought in April 2027 is TH-2027-0014 (the snapshot's sold passes reach 0013) in B's card, the walk's second pass (0015), the email and text fixtures. Seen in `raw/B-phone/009-s2-empty-home-pass-every-visit-done.jpg`.
3. Needs action rows: done by changing the rows (not by adding passes). Failed card opens Christopher Bishop; the failed task and the expiring card open Dale Whitaker's TH-2027-0011 job; "Christian canceled TH-2027-0009" is dropped (no canceled pass is in the Jobs list). Reports' "Revenue this month" now comes from the world's payments (`monthFigures`). Seen in `raw/A-desktop/001-office-ryan-1440-nav-home.jpg`. Skipped: adding the other 2027 passes as Jobs rows (each needs a customer page and a job page).
4. Standalone Schedule stories: done. `standaloneWorld()` is the walkthrough's world (Thu Nov 12, Ryan and Aaron); `SchedulePrototype.stories.tsx` rewritten against it; 67 story tests pass. Exception: the "Order the day" and "Peek beside an Any time chip" stories add three loose stops with no time on purpose (that feature is the story; it cannot occur with exact times). Needs the owner's word on retiring the feature.
5. Receipt toast: done. It named a fixed first name ("Andrea"); it now names the customer whose page is open. Not seen on screen (test checks the source). The receipt page and message dialog still say "Andrea" (their content is B's receipt).
6. Tests: `src/lib/one-world-round2.test.ts` (8 tests: items 1 to 4 and 5).
7. Office Home map and Schedule > Map: done. No route lines or patches anywhere (`DayMap` always draws numbered pins in the person's colour with the start time, a check once done, the next one emphasised; pins that overlap are moved apart). Person legend and driving figures kept. Seen: `raw/A-desktop/001-...nav-home.jpg`, `raw/A-desktop/047-...schedule-map-panel.jpg`.
8. Today's jobs: done. The edge is the person's colour (Ryan orange, Aaron navy) on By job only; By person has none; the area legend is gone, replaced by a legend of the two people. Seen in `001-...nav-home.jpg`.
9. Map pin: it was already pressable with an accessible name; it now is a 44 x 44 button around the 28 px circle, and pressing it moves the card row to that visit (checked by script: card changed from 11:45 to 2:30). `item9-pin-tapped-card-follows.png`.
10. (a) Real: first paint showed the whole area with no pins until the tiles loaded. Pins now draw at once and the map opens on them (`item10a-ryan-home-first-paint.png`, `item10a-aaron-home-first-paint.png`, `item10a-ryan-home-3s.png`). (b) Not real: the Schedule blocks read fine (`raw/A-desktop/047-...`); done blocks are quieter by design.
11. Sign-in: done. The browser's own validation message ("Please fill out this field." or "Please include an '@'...") is now written under the field. `item11-signin-empty.png`.
12. Print is already `window.print()` (a headless capture cannot see the dialog); the receipt's "Card" chip is the selected way (pressing it changes nothing by design). Update your card (Details, Season Pass) now opens the walk's existing card-saved screen; Try again on the two error screens puts the step back to its usual screen. Pressed by test only, no image.
13. Done: Button default, sm, compact are 44 high below md; text links, calendar cells (also at 320), dialog close, split-button caret, Details save buttons, Reschedule, Cancel visit, receipt chips, Google/Apple links, terms links. Directions/Call/Text fits at 320 (`raw/C-ryan-320/10-stop.jpg`). Not done: 12 B targets remain (Tips and offers switch 48 x 28, a few links inside sentences "Text Ryan", "call Ryan", the phone number, "View the card receipt" was edited after the capture), and the quote page's "Add a line / Total" row sits under the pinned bar only in a full-page capture (the bar is fixed); the first People row is cut at the fold at scroll top (scroll edge, not a layout fault). Not looked at: the search placeholder at 320 (capture was blank; a rerun was not made).
14. Done: no unnamed control and no empty heading on C (they were the contents of closed disclosures, now not counted; the real fixes were none needed in code).
15. Skipped as told.

## Needs the owner's words
- Retire the "Order the day" feature and its story (it needs a dated visit with no time)?
- Drop the pass-cancelled Home row, or add canceled passes to the Jobs list?
