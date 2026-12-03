# Audit evidence, Dec 3 2026

Captured from Storybook on :6009 (build of `origin/review-prototypes`). Facts only. Raw images, text and measurements are in `raw/<group>/` (`screens.json` per group); contact sheets in `sheets/`.

## Notes and limits

- A is walked through `admin-walkthrough-clickable--laptop&walkDevice=embedded` (the app without the story's Who-are-you strip), as Ryan the office, at 1440x900 and 375x812. Screens are full-page screenshots; on phone the fixed bottom tab bar therefore appears mid-image where the page is taller than the viewport.
- A phone: the tab bar is My day, Schedule, Customers, Jobs, More; 'My day' opens the field app, so phone Home is not the desktop Home. A phone could not reach, with the harness: the Customers and Jobs Status filter dialogs and the done-visit block (listed as `failed` in A-phone/screens.json); the customer-record primary button on phone timed out (4 s).
- A desktop: records opened were Andrea Dalton and Dale Whitaker (customers), Rosa Delgado (request), Q-2026-0007 (quote), Sprinkler repair and Season Pass TH-2026-0021 (jobs), INV-2026-0003 (invoice). A record's primary action is the first non-More button of its footer; destructive dialogs were not confirmed.
- B is `customer-walkthrough-clickable--walkthrough` via a copy of `scripts/customer-press-through.mjs` (all 15 steps, situations and zero states). C is `admin-tech-view-app--home` (Ryan, admin role) and `--bar-for-a-tech` (tech role: the Aaron Lee row's person) via a copy of `scripts/field-press-through.mjs`; at 320 and 375 the page, at 1440 the app inside its frame.
- Measurements run in the page after a 450 ms settle. `overflowX` counts elements whose content spills (scrollWidth > clientWidth with visible overflow) or whose box passes the viewport edge outside a scroll container; `smallTargets` is phone widths only. `unnamed` means no text, aria-label, title, label or placeholder.
- Dead-control pass: each control is pressed in a fresh visit of its screen; 'changed nothing' means no change to the page text, URL, dialog or menu count, or any aria/state attribute or input value within 1 s, and no new window. 'DOM-only change' (node count changed only) is listed separately. Cap 400 controls per prototype: A stopped after the first screens in walk order (A desktop reached Settings, Schedule Day; A phone reached the Schedule views); B covered the 15 rail steps then the zero states (phone and desktop each to the cap or the end); C covered every tab and sheet. Story-shell controls (Start over, Phone/Desktop) and external/tel/map links are excluded.
- Section 4c is a text heuristic (amounts on the lines above a Total line); a DIFFERS there needs a look at the image, it is not a verdict.

## Screens captured

| group | screens |
|---|---|
| A-desktop | 47 |
| A-phone | 45 |
| B-desktop | 158 |
| B-phone | 158 |
| C-ryan-1440 | 35 |
| C-ryan-320 | 35 |
| C-ryan-375 | 35 |
| C-tech-1440 | 34 |
| C-tech-320 | 34 |
| C-tech-375 | 34 |

## 1. People

### 1a. Every two-word capitalised name seen (stoplist removes service, month, UI and street words; candidate list, not guaranteed people)

| name | mentions | screens | prototypes | example screens |
|---|---|---|---|---|
| Christopher Bishop | 90 | 81 | C | 02-activity.txt [C-ryan-1440]; 16-next-visit.txt [C-ryan-1440] |
| Andrea Dalton | 121 | 70 | A,B,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 004-office-ryan-1440-nav-requests.txt [A-desktop] |
| Amy Dawson | 63 | 51 | C | 02-activity.txt [C-ryan-1440]; 02-activity.txt [C-ryan-1440] |
| Paul Anderson | 57 | 51 | C | 02-activity.txt [C-ryan-1440]; 20-messages-tab.txt [C-ryan-1440] |
| Bryan Foster | 52 | 49 | A,C | 001-office-ryan-375-nav-home.txt [A-phone]; 01-home.txt [C-ryan-1440] |
| Nick Larson | 51 | 42 | C | 02-activity.txt [C-ryan-1440]; 20-messages-tab.txt [C-ryan-1440] |
| Christopher Hayes | 39 | 36 | C | 01-home.txt [C-ryan-1440]; 02-activity.txt [C-ryan-1440] |
| Cory Hayes | 36 | 36 | C | 27-search-chip-jobs.txt [C-ryan-1440]; 27-search-chip-jobs.txt [C-ryan-320] |
| Megan Grant | 33 | 33 | C | 01-home.txt [C-ryan-1440]; 02-activity.txt [C-ryan-1440] |
| Dana Cho | 35 | 32 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| Josh Keller | 30 | 30 | C | 01-home.txt [C-ryan-1440]; 04-back-home.txt [C-ryan-1440] |
| Greg Olsen | 62 | 29 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Nora Quinn | 27 | 27 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Chris Dawson | 30 | 27 | C | 01-home.txt [C-ryan-1440]; 02-activity.txt [C-ryan-1440] |
| Ravi Shah | 36 | 26 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| Beth Orr | 28 | 22 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Hal Reed | 28 | 22 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Dale Whitaker | 35 | 21 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Sam Ortiz | 42 | 20 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Reese Holloway | 18 | 18 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Joe Alvarez | 49 | 18 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Priya Shah | 29 | 18 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Ana Ruiz | 28 | 17 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Owen Pratt | 16 | 16 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Marcus Bell | 16 | 16 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Tom Becker | 16 | 16 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Ivy Lund | 14 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Gus Pratt | 11 | 11 | A,C | 006-office-ryan-1440-nav-jobs.txt [A-desktop]; 043-office-ryan-1440-customers-show-archived [A-desktop] |
| Abby Reed | 9 | 9 | C | 20-messages-tab.txt [C-ryan-1440]; 21-messages-thread.txt [C-ryan-1440] |
| Rosa Delgado | 17 | 7 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 026-office-ryan-1440-record-request-rosa-del [A-desktop] |
| Hunter Pro | 6 | 6 | B | 119-s13-details.txt [B-desktop]; 120-s13-details-lower.txt [B-desktop] |
| Jair Owens | 6 | 6 | C | 27-search-chip-jobs.txt [C-ryan-1440]; 27-search-chip-jobs.txt [C-ryan-320] |
| Paul Vance | 6 | 6 | C | 27-search-chip-jobs.txt [C-ryan-1440]; 27-search-chip-jobs.txt [C-ryan-320] |
| Priya Nair | 5 | 5 | A | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 043-office-ryan-1440-customers-show-archived [A-desktop] |
| Katie Baker | 3 | 3 | C | 20-messages-tab.txt [C-ryan-1440]; 20-messages-tab.txt [C-ryan-320] |
| Lindsey Coleman | 3 | 3 | C | 27-search-chip-jobs.txt [C-ryan-1440]; 27-search-chip-jobs.txt [C-ryan-320] |
| Andy Larson | 3 | 3 | C | 27-search-chip-jobs.txt [C-ryan-1440]; 27-search-chip-jobs.txt [C-ryan-320] |
| Ricky Keller | 3 | 3 | C | 27-search-chip-jobs.txt [C-ryan-1440]; 27-search-chip-jobs.txt [C-ryan-320] |
| Kelly Nolan | 3 | 3 | C | 27-search-chip-jobs.txt [C-ryan-1440]; 27-search-chip-jobs.txt [C-ryan-320] |
| Kevin Marsh | 2 | 2 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 004-office-ryan-375-nav-requests.txt [A-phone] |
| Tom Ellis | 2 | 2 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 004-office-ryan-375-nav-requests.txt [A-phone] |
| Ben Harlan | 2 | 2 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 004-office-ryan-375-nav-requests.txt [A-phone] |

### 1b. Same first name with more than one surname (possible same role under different names)

| first name | full names | prototypes per name |
|---|---|---|
| Priya | Priya Nair / Priya Shah | Priya Nair: A; Priya Shah: A,C |
| Tom | Tom Becker / Tom Ellis | Tom Becker: A,C; Tom Ellis: A |
| Christopher | Christopher Hayes / Christopher Bishop | Christopher Hayes: C; Christopher Bishop: C |
| Paul | Paul Anderson / Paul Vance | Paul Anderson: C; Paul Vance: C |

### 1c. Staff names: prototypes and screens

| staff name | A | B | C | example |
|---|---|---|---|---|
| Ryan Garner | 23 | 0 | 15 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Ryan | 68 | 88 | 48 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Aaron Lee | 0 | 0 | 18 | 01-home.txt [C-ryan-1440] |
| Aaron | 0 | 0 | 54 | 01-home.txt [C-ryan-1440] |
| Tech Two | 0 | 0 | 0 |  |
| Second truck | 0 | 0 | 0 |  |
| Hannah Garner | 11 | 0 | 0 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Hannah | 62 | 0 | 0 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Hannahn.garner | 0 | 0 | 0 |  |

### 1d. Per customer name, every address, zone count and phone number on any screen that names them (screens are whole pages, so other people's addresses on the same screen also appear: treat as co-occurrence, with counts)

| customer | addresses (screens) | zone counts (screens) | phones (screens) |
|---|---|---|---|
| Abby Reed | 267 Meadowlark Ln (3); 312 Cherry Ave (3); 847 Main St (3); 100 Briggs St (3); 154 Aspen Ct (3); 206 Coal Creek Dr (3); 422 Coal Creek Dr (3); 588 Cherry Ave (3); 153 Weld County Rd (3); 792 Cherry Ave (3) |  | (970) 555-6143 (6) |
| Amy Dawson | 208 Briggs St (12); 154 Aspen Ct (15); 100 Briggs St (51); 312 Cherry Ave (36); 153 Weld County Rd (27); 792 Cherry Ave (15); 206 Coal Creek Dr (36); 267 Meadowlark Ln (3); 847 Main St (3); 422 Coal Creek Dr (12); 588 Cherry Ave (3); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (27); 418 Aspen Ct (6); 471 Meadowlark Ln (6) |  |  |
| Ana Ruiz | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 00 Cedar Way (1); 00 Elm Dr (1); 00 Oak Ct (1); 30 Birch Ln (1); 00 Shadow Ln (1); 00 Aspen Dr (1); 00 Willow Dr (1); 00 Pine St (1); 30 Elm Dr (1); 00 Birch Ln (1); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |
| Andrea Dalton | 480 Briggs St (59); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 00 Cedar Way (1); 00 Elm Dr (1); 00 Oak Ct (1); 30 Birch Ln (1); 00 Shadow Ln (1); 00 Aspen Dr (1); 00 Willow Dr (1); 00 Pine St (1); 30 Elm Dr (1); 00 Birch Ln (1); 267 Meadowlark Ln (3); 312 Cherry Ave (6); 847 Main St (3); 100 Briggs St (6); 154 Aspen Ct (6); 206 Coal Creek Dr (6); 422 Coal Creek Dr (6); 588 Cherry Ave (3); 153 Weld County Rd (6); 792 Cherry Ave (6); 208 Briggs St (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) | 6 (4); 8 (14) | (970) 555-0123 (33); (970) 692-7270 (10) |
| Andy Larson | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Beth Orr | 480 Briggs St (6); 91 Main St (5); 212 Main St (5); 77 Aspen Way (5); 41 Cottonwood Dr (5); 9 Meadow Ln (5); 51 Shadow Ln (5); 22 Pine St (5); 7 Oak Ct (5); 5 Birch Ln (5); 14 Aspen Dr (5); 18 Cedar Way (5); 330 Elm Dr (5); 600 Hill Rd (5); 9 Laurel St (5); 33 Aspen Ct (11); 12 Elk Ct (5); 40 Hill St (5); 8 Willow Dr (5); 70 Ridge Rd (2) |  | (970) 555-0159 (6); (970) 555-0123 (1) |
| Bryan Foster | 792 Cherry Ave (49); 422 Coal Creek Dr (25); 154 Aspen Ct (28); 208 Briggs St (25); 206 Coal Creek Dr (33); 100 Briggs St (15); 312 Cherry Ave (9); 153 Weld County Rd (9); 267 Meadowlark Ln (3); 847 Main St (3); 588 Cherry Ave (3); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Chris Dawson | 154 Aspen Ct (27); 208 Briggs St (24); 792 Cherry Ave (27); 422 Coal Creek Dr (24); 206 Coal Creek Dr (21); 100 Briggs St (15); 312 Cherry Ave (9); 153 Weld County Rd (9); 267 Meadowlark Ln (3); 847 Main St (3); 588 Cherry Ave (3); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Christopher Bishop | 208 Briggs St (9); 154 Aspen Ct (9); 100 Briggs St (39); 312 Cherry Ave (36); 153 Weld County Rd (39); 792 Cherry Ave (9); 206 Coal Creek Dr (78); 267 Meadowlark Ln (3); 847 Main St (3); 422 Coal Creek Dr (6); 588 Cherry Ave (3); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (27); 418 Aspen Ct (6); 471 Meadowlark Ln (6) |  |  |
| Christopher Hayes | 154 Aspen Ct (24); 208 Briggs St (36); 792 Cherry Ave (24); 422 Coal Creek Dr (21); 206 Coal Creek Dr (21); 100 Briggs St (12); 312 Cherry Ave (6); 153 Weld County Rd (6); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Cory Hayes | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (27); 206 Coal Creek Dr (27); 153 Weld County Rd (18); 312 Cherry Ave (27); 365 Pine St (36); 418 Aspen Ct (6); 471 Meadowlark Ln (6) |  |  |
| Dale Whitaker | 480 Briggs St (14); 91 Main St (14); 212 Main St (19); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0140 (5); (970) 555-0123 (1) |
| Dana Cho | 480 Briggs St (15); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (17); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 00 Cedar Way (1); 00 Elm Dr (1); 00 Oak Ct (1); 30 Birch Ln (1); 00 Shadow Ln (1); 00 Aspen Dr (1); 00 Willow Dr (1); 00 Pine St (1); 30 Elm Dr (1); 00 Birch Ln (1); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (2); (970) 555-0171 (3) |
| Greg Olsen | 480 Briggs St (15); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (2) |
| Gus Pratt | 480 Briggs St (11); 91 Main St (11); 212 Main St (11); 51 Shadow Ln (11); 22 Pine St (11); 7 Oak Ct (11); 5 Birch Ln (11); 14 Aspen Dr (11); 18 Cedar Way (11); 330 Elm Dr (11); 600 Hill Rd (11); 41 Cottonwood Dr (11); 9 Meadow Ln (11); 70 Ridge Rd (11); 12 Elk Ct (11); 9 Laurel St (11); 8 Willow Dr (11); 77 Aspen Way (2); 33 Aspen Ct (2); 40 Hill St (2); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |
| Hal Reed | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (20); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (7) |
| Hunter Pro | 480 Briggs St (6) |  | (970) 692-7270 (6) |
| Ivy Lund | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |
| Jair Owens | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (6); 206 Coal Creek Dr (6); 153 Weld County Rd (6); 312 Cherry Ave (6); 365 Pine St (6); 418 Aspen Ct (6); 471 Meadowlark Ln (6) |  |  |
| Joe Alvarez | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |
| Josh Keller | 154 Aspen Ct (24); 208 Briggs St (21); 792 Cherry Ave (24); 422 Coal Creek Dr (30); 206 Coal Creek Dr (18); 267 Meadowlark Ln (3); 312 Cherry Ave (6); 847 Main St (3); 100 Briggs St (12); 588 Cherry Ave (3); 153 Weld County Rd (6); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Katie Baker | 267 Meadowlark Ln (3); 312 Cherry Ave (3); 847 Main St (3); 100 Briggs St (3); 154 Aspen Ct (3); 206 Coal Creek Dr (3); 422 Coal Creek Dr (3); 588 Cherry Ave (3); 153 Weld County Rd (3); 792 Cherry Ave (3) |  |  |
| Kelly Nolan | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Lindsey Coleman | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Marcus Bell | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |
| Megan Grant | 154 Aspen Ct (33); 208 Briggs St (33); 792 Cherry Ave (33); 422 Coal Creek Dr (30); 206 Coal Creek Dr (18); 100 Briggs St (15); 312 Cherry Ave (9); 153 Weld County Rd (9); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (6); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Nick Larson | 208 Briggs St (6); 154 Aspen Ct (9); 100 Briggs St (30); 312 Cherry Ave (27); 153 Weld County Rd (39); 792 Cherry Ave (9); 206 Coal Creek Dr (27); 267 Meadowlark Ln (3); 847 Main St (3); 422 Coal Creek Dr (6); 588 Cherry Ave (3); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (18); 418 Aspen Ct (6); 471 Meadowlark Ln (6) |  |  |
| Nora Quinn | 480 Briggs St (15); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 00 Cedar Way (1); 00 Elm Dr (1); 00 Oak Ct (1); 30 Birch Ln (1); 00 Shadow Ln (1); 00 Aspen Dr (1); 00 Willow Dr (1); 00 Pine St (1); 30 Elm Dr (1); 00 Birch Ln (1); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (2) |
| Owen Pratt | 480 Briggs St (6); 91 Main St (5); 212 Main St (5); 77 Aspen Way (5); 41 Cottonwood Dr (5); 9 Meadow Ln (5); 51 Shadow Ln (5); 22 Pine St (5); 7 Oak Ct (5); 5 Birch Ln (5); 14 Aspen Dr (5); 18 Cedar Way (5); 330 Elm Dr (5); 600 Hill Rd (5); 9 Laurel St (5); 33 Aspen Ct (5); 12 Elk Ct (5); 40 Hill St (5); 8 Willow Dr (5); 70 Ridge Rd (2) |  | (970) 555-0123 (1) |
| Paul Anderson | 208 Briggs St (6); 154 Aspen Ct (9); 100 Briggs St (45); 312 Cherry Ave (48); 153 Weld County Rd (27); 792 Cherry Ave (9); 206 Coal Creek Dr (42); 267 Meadowlark Ln (3); 847 Main St (3); 422 Coal Creek Dr (6); 588 Cherry Ave (3); 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 365 Pine St (33); 418 Aspen Ct (6); 471 Meadowlark Ln (6) |  | (970) 555-1148 (6) |
| Paul Vance | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (6); 206 Coal Creek Dr (6); 153 Weld County Rd (6); 312 Cherry Ave (6); 365 Pine St (6); 418 Aspen Ct (6); 471 Meadowlark Ln (6) |  |  |
| Priya Nair | 480 Briggs St (5); 91 Main St (5); 212 Main St (5); 77 Aspen Way (5); 41 Cottonwood Dr (5); 9 Meadow Ln (5); 51 Shadow Ln (5); 22 Pine St (5); 7 Oak Ct (5); 5 Birch Ln (5); 14 Aspen Dr (5); 18 Cedar Way (5); 330 Elm Dr (5); 600 Hill Rd (5); 9 Laurel St (5); 33 Aspen Ct (5); 12 Elk Ct (5); 40 Hill St (5); 8 Willow Dr (5); 70 Ridge Rd (2) |  |  |
| Priya Shah | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |
| Ravi Shah | 480 Briggs St (15); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (2) |
| Reese Holloway | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |
| Ricky Keller | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 70 Ridge Rd (3); 12 Elk Ct (3); 9 Laurel St (3); 8 Willow Dr (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  |  |
| Rosa Delgado | 212 Spruce Ct (5) |  | (970) 555-0166 (5) |
| Sam Ortiz | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |
| Tom Becker | 480 Briggs St (14); 91 Main St (14); 212 Main St (14); 77 Aspen Way (5); 41 Cottonwood Dr (14); 9 Meadow Ln (14); 51 Shadow Ln (14); 22 Pine St (14); 7 Oak Ct (14); 5 Birch Ln (14); 14 Aspen Dr (14); 18 Cedar Way (14); 330 Elm Dr (14); 600 Hill Rd (14); 9 Laurel St (14); 33 Aspen Ct (5); 12 Elk Ct (14); 40 Hill St (5); 8 Willow Dr (14); 70 Ridge Rd (11); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3) |  | (970) 555-0123 (1) |

## 2. Time ranges and stale time words

Total range hits: 256. By kind: customer screen 0; staff screen, customer-facing text 0; staff screen 256.

| kind | prototype | match | line | file |
|---|---|---|---|---|
| staff screen | A desktop | 8 to 8:30 am | 8 to 8:30 am | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 9 to 10 am | 9 to 10 am | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 9:30 to 10:30 am | 9:30 to 10:30 am | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 10 am to 12 pm | 10 am to 12 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 2 to 3 pm | 2 to 3 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Hannah off 12 to 2 pm | 002-office-ryan-1440-nav-schedule.txt [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Fri, Nov 20, 12 to 2 pm | 009-office-ryan-1440-nav-settings.txt [A-desktop] |
| staff screen | A desktop | 9:00 to 10:00 am | 9:00 to 10:00 am Aspen Dr | 010-office-ryan-1440-schedule-day.txt [A-desktop] |
| staff screen | A desktop | 9:30 to 10:30 am | 9:30 to 10:30 am Birch Ln | 010-office-ryan-1440-schedule-day.txt [A-desktop] |
| staff screen | A desktop | 10:00 am to 12:00 pm | 10:00 am to 12:00 pm Pine St | 010-office-ryan-1440-schedule-day.txt [A-desktop] |
| staff screen | A desktop | 2:00 to 3:00 pm | 2:00 to 3:00 pm Pine St | 010-office-ryan-1440-schedule-day.txt [A-desktop] |
| staff screen | A desktop | 8 to 8:30 am | Dana Cho	Erie	Fall blowout	Mon, Nov 16	8 to 8:30 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9 to 10 am | Priya Shah	Lafayette	Repair	Mon, Nov 16	9 to 10 am	Hannah Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8:30 to 9 am | Greg Olsen	Erie	Fall blowout	Tue, Nov 17	8:30 to 9 am	Hannah Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 10 am to 12 pm | Lena Park	Lafayette	Repair	Tue, Nov 17	10 am to 12 pm	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 1 to 1:30 pm | Reese Holloway	Firestone	Fall blowout	Tue, Nov 17	1 to 1:30 pm	Hannah Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9:30 to 10:30 am | Greg Olsen	Erie	Repair	Wed, Nov 18	9:30 to 10:30 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 10 am to 12 pm | Joe Alvarez	Louisville	Repair	Wed, Nov 18	10 am to 12 pm	Hannah Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 2 to 3 pm | Joe Alvarez	Louisville	Repair	Wed, Nov 18	2 to 3 pm	Hannah Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8 to 8:30 am | Ravi Shah	Firestone	Fall blowout	Wed, Nov 18	8 to 8:30 am	Hannah Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9 to 10 am | Sam Ortiz	Firestone	Repair	Wed, Nov 18	9 to 10 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 10 to 10:30 am | Greg Olsen	Erie	Fall blowout	Thu, Nov 19	10 to 10:30 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8:30 to 9:30 am | Priya Shah	Lafayette	Repair	Thu, Nov 19	8:30 to 9:30 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9 to 10 am | Sam Ortiz	Firestone	Repair	Thu, Nov 19	9 to 10 am	Hannah Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 11 am to 12 pm | Greg Olsen	Erie	Repair	Fri, Nov 20	11 am to 12 pm	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9 to 10 am | Joe Alvarez	Louisville	Repair	Fri, Nov 20	9 to 10 am	Hannah Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8 to 8:30 am | Sam Ortiz	Firestone	Fall blowout	Fri, Nov 20	8 to 8:30 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Hannah off 12 to 2 pm | 013-office-ryan-1440-schedule-unscheduled-pa [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Hannah off 12 to 2 pm | 014-office-ryan-1440-schedule-map-panel.txt [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Hannah off 12 to 2 pm | 015-office-ryan-1440-schedule-people-menu.tx [A-desktop] |
| staff screen | A desktop | 10:30 am to 12:30 pm | 10:30 am to 12:30 pm | 032-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| staff screen | A desktop | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 032-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| staff screen | A desktop | 8:00 to 10:00 am | 8:00 to 10:00 am | 032-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| staff screen | A desktop | 8:00 to 10:00 am | 8:00 to 10:00 am | 032-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| staff screen | A desktop | 8:00 to 10:00 am | 8:00 to 10:00 am | 032-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Hannah off 12 to 2 pm | 039-office-ryan-1440-new-job.txt [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Hannah off 12 to 2 pm | 046-office-ryan-1440-visit-from-schedule.txt [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Hannah off 12 to 2 pm | 047-office-ryan-1440-visit-from-schedule-a-d [A-desktop] |
| staff screen | A desktop | 8:00 to 8:30 am | Mon, Nov 16, 8:00 to 8:30 am | 047-office-ryan-1440-visit-from-schedule-a-d [A-desktop] |
| staff screen | A phone | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 001-office-ryan-375-nav-home.txt [A-phone] |
| staff screen | A phone | 12 to 2 pm | Fri, Nov 20, 12 to 2 pm | 009-office-ryan-375-nav-settings.txt [A-phone] |
| staff screen | A phone | 8 to 8:30 am | Mon, Nov 16 · 8 to 8:30 am · Ryan Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 9 to 10 am | Mon, Nov 16 · 9 to 10 am · Hannah Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 8:30 to 9 am | Tue, Nov 17 · 8:30 to 9 am · Hannah Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 10 am to 12 pm | Tue, Nov 17 · 10 am to 12 pm · Ryan Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 1 to 1:30 pm | Tue, Nov 17 · 1 to 1:30 pm · Hannah Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 9:30 to 10:30 am | Wed, Nov 18 · 9:30 to 10:30 am · Ryan Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 10 am to 12 pm | Wed, Nov 18 · 10 am to 12 pm · Hannah Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 2 to 3 pm | Wed, Nov 18 · 2 to 3 pm · Hannah Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 8 to 8:30 am | Wed, Nov 18 · 8 to 8:30 am · Hannah Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 9 to 10 am | Wed, Nov 18 · 9 to 10 am · Ryan Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 10 to 10:30 am | Thu, Nov 19 · 10 to 10:30 am · Ryan Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 8:30 to 9:30 am | Thu, Nov 19 · 8:30 to 9:30 am · Ryan Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 9 to 10 am | Thu, Nov 19 · 9 to 10 am · Hannah Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 11 am to 12 pm | Fri, Nov 20 · 11 am to 12 pm · Ryan Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 9 to 10 am | Fri, Nov 20 · 9 to 10 am · Hannah Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 8 to 8:30 am | Fri, Nov 20 · 8 to 8:30 am · Ryan Garner | 012-office-ryan-375-schedule-list.txt [A-phone] |
| staff screen | A phone | 10:30 am to 12:30 pm | 10:30 am to 12:30 pm | 027-office-ryan-375-record-job-one-off-sprin [A-phone] |
| staff screen | A phone | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 027-office-ryan-375-record-job-one-off-sprin [A-phone] |
| staff screen | A phone | 8:00 to 10:00 am | 8:00 to 10:00 am | 027-office-ryan-375-record-job-one-off-sprin [A-phone] |
| staff screen | A phone | 8:00 to 10:00 am | 8:00 to 10:00 am | 027-office-ryan-375-record-job-one-off-sprin [A-phone] |
| staff screen | A phone | 8:00 to 10:00 am | 8:00 to 10:00 am | 027-office-ryan-375-record-job-one-off-sprin [A-phone] |
| staff screen | A phone | 9:00 to 10:00 am | Wed, Nov 18, 9:00 to 10:00 am | 034-office-ryan-375-visit-from-schedule.txt [A-phone] |
| staff screen | A phone | 9:00 to 10:00 am | Wed, Nov 18, 9:00 to 10:00 am | 040-office-ryan-375-visit-from-schedule.txt [A-phone] |
| staff screen | C Ryan 1440 | 8:30 to 9 am | 8:30 to 9 am | 01-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 10 to 10:30 am | 10 to 10:30 am | 01-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 01-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 2:30 to 3 pm | 2:30 to 3 pm | 01-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 4 to 4:30 pm | 4 to 4:30 pm | 01-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 10 to 10:30 am | 10 to 10:30 am | 03-activity-row.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 8:30 to 9 am | 8:30 to 9 am | 04-back-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 10 to 10:30 am | 10 to 10:30 am | 04-back-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 04-back-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 2:30 to 3 pm | 2:30 to 3 pm | 04-back-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 4 to 4:30 pm | 4 to 4:30 pm | 04-back-home.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 8:30 to 9 am | 8:30 to 9 am | 05-more.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 10 to 10:30 am | 10 to 10:30 am | 05-more.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 05-more.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 2:30 to 3 pm | 2:30 to 3 pm | 05-more.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 4 to 4:30 pm | 4 to 4:30 pm | 05-more.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 8:30 to 9 am | 8:30 to 9 am | 08-home-again.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 10 to 10:30 am | 10 to 10:30 am | 08-home-again.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 08-home-again.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 2:30 to 3 pm | 2:30 to 3 pm | 08-home-again.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 4 to 4:30 pm | 4 to 4:30 pm | 08-home-again.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 09-on-my-way.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 10-stop.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 16-next-visit.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 17-not-done.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 18-not-done-pick-day.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 2:30 to 3 pm | 2:30 to 3 pm | 19-not-done-moved.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 2:30 to 3 pm | 2:30 to 3 pm | 32-schedule-tab.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 4 to 4:30 pm | 4 to 4:30 pm | 33-open-a-stop.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 4 to 4:30 pm | 4 to 4:30 pm | 34-directions.txt [C-ryan-1440] |
| staff screen | C Ryan 1440 | 2:30 to 3 pm | 2:30 to 3 pm | 35-people-control.txt [C-ryan-1440] |
| staff screen | C Ryan 320 | 8:30 to 9 am | 8:30 to 9 am | 01-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 10 to 10:30 am | 10 to 10:30 am | 01-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 01-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 01-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 4 to 4:30 pm | 4 to 4:30 pm | 01-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 10 to 10:30 am | 10 to 10:30 am | 03-activity-row.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 8:30 to 9 am | 8:30 to 9 am | 04-back-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 10 to 10:30 am | 10 to 10:30 am | 04-back-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 04-back-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 04-back-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 4 to 4:30 pm | 4 to 4:30 pm | 04-back-home.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 8:30 to 9 am | 8:30 to 9 am | 05-more.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 10 to 10:30 am | 10 to 10:30 am | 05-more.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 05-more.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 05-more.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 4 to 4:30 pm | 4 to 4:30 pm | 05-more.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 8:30 to 9 am | 8:30 to 9 am | 08-home-again.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 10 to 10:30 am | 10 to 10:30 am | 08-home-again.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 08-home-again.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 08-home-again.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 4 to 4:30 pm | 4 to 4:30 pm | 08-home-again.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 09-on-my-way.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 10-stop.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 16-next-visit.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 17-not-done.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 18-not-done-pick-day.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 19-not-done-moved.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 32-schedule-tab.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 4 to 4:30 pm | 4 to 4:30 pm | 33-open-a-stop.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 4 to 4:30 pm | 4 to 4:30 pm | 34-directions.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 35-people-control.txt [C-ryan-320] |
| staff screen | C Ryan 375 | 8:30 to 9 am | 8:30 to 9 am | 01-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 10 to 10:30 am | 10 to 10:30 am | 01-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 01-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 01-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 4 to 4:30 pm | 4 to 4:30 pm | 01-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 10 to 10:30 am | 10 to 10:30 am | 03-activity-row.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 8:30 to 9 am | 8:30 to 9 am | 04-back-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 10 to 10:30 am | 10 to 10:30 am | 04-back-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 04-back-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 04-back-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 4 to 4:30 pm | 4 to 4:30 pm | 04-back-home.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 8:30 to 9 am | 8:30 to 9 am | 05-more.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 10 to 10:30 am | 10 to 10:30 am | 05-more.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 05-more.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 05-more.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 4 to 4:30 pm | 4 to 4:30 pm | 05-more.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 8:30 to 9 am | 8:30 to 9 am | 08-home-again.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 10 to 10:30 am | 10 to 10:30 am | 08-home-again.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 08-home-again.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 08-home-again.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 4 to 4:30 pm | 4 to 4:30 pm | 08-home-again.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 09-on-my-way.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 10-stop.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 16-next-visit.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 17-not-done.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 18-not-done-pick-day.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 19-not-done-moved.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 32-schedule-tab.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 4 to 4:30 pm | 4 to 4:30 pm | 33-open-a-stop.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 4 to 4:30 pm | 4 to 4:30 pm | 34-directions.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 35-people-control.txt [C-ryan-375] |
| staff screen | C Aaron/tech 1440 | 8 to 8:30 am | 8 to 8:30 am | 01-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 01-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 01-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 01-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 01-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 8 to 8:30 am | 8 to 8:30 am | 03-activity-row.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 8 to 8:30 am | 8 to 8:30 am | 04-back-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 04-back-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 04-back-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 04-back-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 04-back-home.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 8 to 8:30 am | 8 to 8:30 am | 05-more.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 05-more.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 05-more.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 05-more.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 05-more.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 9 to 11 am | 9 to 11 am | 07-needs-action-row.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 8 to 8:30 am | 8 to 8:30 am | 08-home-again.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 08-home-again.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 08-home-again.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 08-home-again.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 08-home-again.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 09-on-my-way.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 11:30 am to 12 pm | 11:30 am to 12 pm | 10-stop.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 16-next-visit.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 17-not-done.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 18-not-done-pick-day.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 19-not-done-moved.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 8 to 8:30 am | 8 to 8:30 am | 28-job-page.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 31-schedule-tab.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 32-open-a-stop.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 33-directions.txt [C-tech-1440] |
| staff screen | C Aaron/tech 1440 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 34-people-control.txt [C-tech-1440] |
| staff screen | C Aaron/tech 320 | 8 to 8:30 am | 8 to 8:30 am | 01-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 01-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 01-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 01-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 01-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 8 to 8:30 am | 8 to 8:30 am | 03-activity-row.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 8 to 8:30 am | 8 to 8:30 am | 04-back-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 04-back-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 04-back-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 04-back-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 04-back-home.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 8 to 8:30 am | 8 to 8:30 am | 05-more.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 05-more.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 05-more.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 05-more.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 05-more.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 9 to 11 am | 9 to 11 am | 07-needs-action-row.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 8 to 8:30 am | 8 to 8:30 am | 08-home-again.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 08-home-again.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 08-home-again.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 08-home-again.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 08-home-again.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 09-on-my-way.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 10-stop.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 16-next-visit.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 17-not-done.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 18-not-done-pick-day.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 19-not-done-moved.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 8 to 8:30 am | 8 to 8:30 am | 28-job-page.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 31-schedule-tab.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 32-open-a-stop.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 33-directions.txt [C-tech-320] |
| staff screen | C Aaron/tech 320 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 34-people-control.txt [C-tech-320] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 01-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 01-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 01-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 01-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 01-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 03-activity-row.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 04-back-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 04-back-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 04-back-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 04-back-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 04-back-home.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 05-more.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 05-more.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 05-more.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 05-more.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 05-more.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 9 to 11 am | 9 to 11 am | 07-needs-action-row.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 09-on-my-way.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 10-stop.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 16-next-visit.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 17-not-done.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 18-not-done-pick-day.txt [C-tech-375] |

(first 250 of 256)

| phrase | A screens | B screens | C screens | examples |
|---|---|---|---|---|
| window | 10 | 0 | 0 | "Blowout window opens from October 5 to October 1" 009-office-ryan-1440-nav-settings.txt [A-desktop] \|\| "A visit whose window is open now or opens within this many days takes " 016-office-ryan-1440-settings-services.txt [A-desktop] \|\| "Blowout window opens from October 5 to October 1" 017-office-ryan-1440-settings-billing.txt [A-desktop] |
| We'll text you the time | 5 | 0 | 0 | "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day" 020-office-ryan-1440-record-customer-andrea- [A-desktop] \|\| "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day" 021-office-ryan-1440-record-customer-andrea- [A-desktop] \|\| "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day" 022-office-ryan-1440-record-customer-andrea- [A-desktop] |
| tell you the day. (no 'and time') | 0 | 0 | 0 |  |
| Any time | 23 | 2 | 0 | "Any time" 002-office-ryan-1440-nav-schedule.txt [A-desktop] \|\| "Any time" 010-office-ryan-1440-schedule-day.txt [A-desktop] \|\| "Ana Ruiz	Louisville	Repair	Mon, Nov 16	Any time	Ryan Garner" 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| between N and N | 0 | 0 | 0 |  |
| Time window | 0 | 0 | 0 |  |

## 3. State words (screens containing the word, total occurrences)

| word | A desktop | A phone | B | C |
|---|---|---|---|---|
| Done | 3 screens / 7 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 3 screens / 7 (e.g. 015-office-ryan-375-schedule-people-menu.txt [A-phone]) | 31 screens / 44 (e.g. 006-s2-empty-home-returning-october.txt [B-desktop]) | 15 screens / 15 (e.g. 01-home.txt [C-ryan-1440]) |
| Complete / Completed | 18 screens / 49 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 17 screens / 69 (e.g. 006-office-ryan-375-nav-jobs.txt [A-phone]) | 8 screens / 8 (e.g. 005-s2-empty-home-new-customer-april.txt [B-desktop]) | 60 screens / 114 (e.g. 01-home.txt [C-ryan-1440]) |
| Late | 5 screens / 6 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 7 screens / 7 (e.g. 006-office-ryan-375-nav-jobs.txt [A-phone]) | 20 screens / 68 (e.g. 084-s11-pass-april-fall-blowout.txt [B-desktop]) | 15 screens / 15 (e.g. 06-needs-line.txt [C-ryan-1440]) |
| Past its window | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Past due | 47 screens / 67 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 9 screens / 28 (e.g. 006-office-ryan-375-nav-jobs.txt [A-phone]) | 2 screens / 3 (e.g. 037-s6-home-invoice-past-due.txt [B-desktop]) | 3 screens / 12 (e.g. 27-search-chip-jobs.txt [C-ryan-1440]) |
| Overdue | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Unpaid | 20 screens / 39 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 17 screens / 27 (e.g. 001-office-ryan-375-nav-home.txt [A-phone]) | 14 screens / 14 (e.g. 007-s2-empty-home-invoice-waiting.txt [B-desktop]) | 39 screens / 51 (e.g. 01-home.txt [C-ryan-1440]) |
| Owed | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Canceled | 3 screens / 4 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 5 screens / 5 (e.g. 006-office-ryan-375-nav-jobs.txt [A-phone]) | 6 screens / 14 (e.g. 034-s6-home-visit-canceled.txt [B-desktop]) | 3 screens / 3 (e.g. 27-search-chip-jobs.txt [C-ryan-1440]) |
| Cancelled | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| stop / stops | 4 screens / 9 (e.g. 018-office-ryan-1440-settings-messages.txt [A-desktop]) | 4 screens / 12 (e.g. 001-office-ryan-375-nav-home.txt [A-phone]) | 4 screens / 4 (e.g. 029-s5-texts-top.txt [B-desktop]) | 21 screens / 51 (e.g. 19-not-done-moved.txt [C-ryan-1440]) |
| visit / visits | 33 screens / 185 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 25 screens / 136 (e.g. 001-office-ryan-375-nav-home.txt [A-phone]) | 208 screens / 549 (e.g. 005-s2-empty-home-new-customer-april.txt [B-desktop]) | 120 screens / 258 (e.g. 01-home.txt [C-ryan-1440]) |
| Bill / Billing / bill | 18 screens / 44 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 10 screens / 20 (e.g. 016-office-ryan-375-record-customer-andrea-d [A-phone]) | 0 screens / 0 | 15 screens / 27 (e.g. 25-search-customer.txt [C-ryan-1440]) |
| Invoice | 47 screens / 140 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 15 screens / 76 (e.g. 006-office-ryan-375-nav-jobs.txt [A-phone]) | 31 screens / 49 (e.g. 007-s2-empty-home-invoice-waiting.txt [B-desktop]) | 27 screens / 33 (e.g. 11-mark-done.txt [C-ryan-1440]) |
| truck | 5 screens / 5 (e.g. 009-office-ryan-1440-nav-settings.txt [A-desktop]) | 5 screens / 5 (e.g. 009-office-ryan-375-nav-settings.txt [A-phone]) | 0 screens / 0 | 0 screens / 0 |
| trip | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| request | 47 screens / 73 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 44 screens / 69 (e.g. 002-office-ryan-375-nav-schedule.txt [A-phone]) | 8 screens / 8 (e.g. 013-s3-book-service-step.txt [B-desktop]) | 9 screens / 12 (e.g. 23-search-tab.txt [C-ryan-1440]) |
| job | 47 screens / 195 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 44 screens / 115 (e.g. 002-office-ryan-375-nav-schedule.txt [A-phone]) | 0 screens / 0 | 126 screens / 162 (e.g. 03-activity-row.txt [C-ryan-1440]) |
| Scheduled | 18 screens / 56 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 17 screens / 66 (e.g. 006-office-ryan-375-nav-jobs.txt [A-phone]) | 0 screens / 0 | 9 screens / 72 (e.g. 27-search-chip-jobs.txt [C-ryan-1440]) |
| Unscheduled | 22 screens / 37 (e.g. 002-office-ryan-1440-nav-schedule.txt [A-desktop]) | 14 screens / 24 (e.g. 003-office-ryan-375-nav-customers.txt [A-phone]) | 0 screens / 0 | 6 screens / 12 (e.g. 27-search-chip-jobs.txt [C-ryan-1440]) |
| Active | 15 screens / 74 (e.g. 003-office-ryan-1440-nav-customers.txt [A-desktop]) | 11 screens / 52 (e.g. 003-office-ryan-375-nav-customers.txt [A-phone]) | 0 screens / 0 | 24 screens / 24 (e.g. 09-on-my-way.txt [C-ryan-1440]) |
| Skipped | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Paid | 20 screens / 79 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 20 screens / 82 (e.g. 001-office-ryan-375-nav-home.txt [A-phone]) | 37 screens / 49 (e.g. 006-s2-empty-home-returning-october.txt [B-desktop]) | 51 screens / 90 (e.g. 01-home.txt [C-ryan-1440]) |

Words that should not be on customer screens (B), with lines:

| word | line | file |
|---|---|---|
| Complete | Complete system activation and check. | 005-s2-empty-home-new-customer-april.txt [B-desktop] |
| Complete | Complete system activation and check. | 007-s2-empty-home-invoice-waiting.txt [B-desktop] |
| request | Request one | 013-s3-book-service-step.txt [B-desktop] |
| request | Request one | 014-s3-book-service-chosen.txt [B-desktop] |
| request | Request one | 021-s4-book-again-service.txt [B-desktop] |
| stop | Trailhead: your fall blowout is Tue, Oct 5 at 2:00 pm. Ryan will be there. Doesn't work? Pick another day: trailheadirri | 029-s5-texts-top.txt [B-desktop] |
| stop | Trailhead: your fall blowout is Tue, Oct 5 at 2:00 pm. Ryan will be there. Doesn't work? Pick another day: trailheadirri | 030-s5-texts-bottom.txt [B-desktop] |
| Complete | Complete system activation and check. | 038-s6-home-pass-canceled.txt [B-desktop] |
| Complete | Complete system activation and check. | 131-s16-zero-nothing-booked-new-customer-apr [B-desktop] |
| request | Request one | 146-s16-zero-repair-turned-off.txt [B-desktop] |
| Complete | Complete system activation and check. | 005-s2-empty-home-new-customer-april.txt [B-phone] |
| Complete | Complete system activation and check. | 007-s2-empty-home-invoice-waiting.txt [B-phone] |
| request | Request one | 013-s3-book-service-step.txt [B-phone] |
| request | Request one | 014-s3-book-service-chosen.txt [B-phone] |
| request | Request one | 021-s4-book-again-service.txt [B-phone] |
| stop | Trailhead: your fall blowout is Tue, Oct 5 at 2:00 pm. Ryan will be there. Doesn't work? Pick another day: trailheadirri | 029-s5-texts-top.txt [B-phone] |
| stop | Trailhead: your fall blowout is Tue, Oct 5 at 2:00 pm. Ryan will be there. Doesn't work? Pick another day: trailheadirri | 030-s5-texts-bottom.txt [B-phone] |
| Complete | Complete system activation and check. | 038-s6-home-pass-canceled.txt [B-phone] |
| Complete | Complete system activation and check. | 131-s16-zero-nothing-booked-new-customer-apr [B-phone] |
| request | Request one | 146-s16-zero-repair-turned-off.txt [B-phone] |

## 4. Money

Catalogue read from `src/lib/services.ts`, `src/lib/season-pass.ts`, `src/lib/rachio-data.ts`: repair $145; turn-on $145 up to 8 zones, +$10 a zone; inspection $145 up to 8, +$10; blowout $95 up to 6, +$10; Rachio 8 zones $350, 16 zones $420; water efficiency $145; install, larger repair, lights quoted. Pass = turn-on + blowout (+ inspection add-on).

Dollar amounts found: 1492. Flagged against the catalogue: 5.

### 4a. Flagged amounts

| prototype | amount | service word | line | zones on screen | flag | file |
|---|---|---|---|---|---|---|
| A desktop | $124 | blowout | INV-2026-0038	Reese Holloway	Fall blowout	$124	Nov 17 |  | NOT derivable: blowout is 95 +10/zone over 6 | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| A desktop | $260 | turn-on | Paid in full. $260 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | $260 | turn-on | Paid in full. $260 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 035-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A phone | $260 | turn-on | Paid in full. $260 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 029-office-ryan-375-record-job-season-pass-s [A-phone] |
| A phone | $260 | turn-on | Paid in full. $260 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 030-office-ryan-375-record-job-season-pass-s [A-phone] |

### 4b. Every distinct service and amount on a line together

| service word | amount | lines | prototypes | flag | example |
|---|---|---|---|---|---|
| blowout | $105 | 24 | C Ryan 1440, C Ryan 320, C Ryan 375, C Aaron/tech 1440, C Aaron/tech 320, C Aaron/tech 375 |  | 01-home.txt [C-ryan-1440] |
| blowout | $115 | 14 | A desktop, C Aaron/tech 1440, C Aaron/tech 320, C Aaron/tech 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| blowout | $124 | 1 | A desktop | NOT derivable: blowout is 95 +10/zone over 6 | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| blowout | $145 | 2 | A desktop, A phone |  | 018-office-ryan-1440-settings-messages.txt [A-desktop] |
| blowout | $95 | 87 | C Ryan 1440, C Ryan 320, C Ryan 375, C Aaron/tech 1440, C Aaron/tech 320, C Aaron/tech 375 |  | 01-home.txt [C-ryan-1440] |
| inspection | $145 | 24 | B desktop, B phone |  | 081-s11-pass-april-first-screen.txt [B-desktop] |
| lights | $1,200, | 2 | B desktop, B phone |  | 123-s14-the-quote-text.txt [B-desktop] |
| lights | $1,200 | 9 | A desktop, A phone |  | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| lights | $200 | 4 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| lights | $300 | 8 | A desktop, A phone, B desktop, B phone |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| lights | $750 | 4 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| pass | $290 | 2 | A desktop, A phone |  | 008-office-ryan-1440-nav-reports.txt [A-desktop] |
| pass | $3,765 | 2 | A desktop, A phone |  | 008-office-ryan-1440-nav-reports.txt [A-desktop] |
| repair | $0 | 4 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $1,150 | 4 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $145, | 14 | B desktop, B phone |  | 029-s5-texts-top.txt [B-desktop] |
| repair | $145 | 65 | A desktop, A phone, B desktop, B phone, C Ryan 1440, C Ryan 320, C Ryan 375, C Aaron/tech 1440, C Aaron/tech 320, C Aaron/tech 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| repair | $620 | 8 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $860 | 5 | A desktop |  | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| turn-on | $145 | 21 | A desktop, A phone, C Ryan 1440, C Ryan 320, C Ryan 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| turn-on | $260 | 4 | A desktop, A phone | NOT derivable: turn-on is 145 +10/zone over 8 | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |
| valve | $230 | 1 | A desktop |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |

### 4c. Totals against the rows on the same screen (heuristic: the dollar amounts on the lines directly above a 'Total' line, back to the previous heading/blank, summed)

| prototype | total line | total | rows above | sum | result | file |
|---|---|---|---|---|---|---|
| A desktop | Total $405 | 405 | (none above) |  | no rows found | 020-office-ryan-1440-record-customer-andrea- [A-desktop] |
| A desktop | Total $405 | 405 | (none above) |  | no rows found | 021-office-ryan-1440-record-customer-andrea- [A-desktop] |
| A desktop | Total $405 | 405 | (none above) |  | no rows found | 022-office-ryan-1440-record-customer-andrea- [A-desktop] |
| A desktop | Total $210 | 210 | (none above) |  | no rows found | 023-office-ryan-1440-record-customer-season- [A-desktop] |
| A desktop | Total $210 | 210 | (none above) |  | no rows found | 024-office-ryan-1440-record-customer-season- [A-desktop] |
| A desktop | Total $210 | 210 | (none above) |  | no rows found | 025-office-ryan-1440-record-customer-season- [A-desktop] |
| A desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 028-office-ryan-1440-record-quote-q-2026-000 [A-desktop] |
| A desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 029-office-ryan-1440-record-quote-q-2026-000 [A-desktop] |
| A desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 030-office-ryan-1440-record-quote-q-2026-000 [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 031-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 031-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 032-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 032-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 033-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 033-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | Total $260 | 260 | (none above) |  | no rows found | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 035-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | Total $260 | 260 | (none above) |  | no rows found | 035-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 036-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 037-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 038-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A phone | Total $405 | 405 | (none above) |  | no rows found | 016-office-ryan-375-record-customer-andrea-d [A-phone] |
| A phone | Total $405 | 405 | (none above) |  | no rows found | 017-office-ryan-375-record-customer-andrea-d [A-phone] |
| A phone | Total $210 | 210 | (none above) |  | no rows found | 018-office-ryan-375-record-customer-season-p [A-phone] |
| A phone | Total $210 | 210 | (none above) |  | no rows found | 019-office-ryan-375-record-customer-season-p [A-phone] |
| A phone | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 023-office-ryan-375-record-quote-q-2026-0007 [A-phone] |
| A phone | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 024-office-ryan-375-record-quote-q-2026-0007 [A-phone] |
| A phone | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 025-office-ryan-375-record-quote-q-2026-0007 [A-phone] |
| A phone | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 026-office-ryan-375-record-job-one-off-sprin [A-phone] |
| A phone | Total $145 | 145 | (none above) |  | no rows found | 026-office-ryan-375-record-job-one-off-sprin [A-phone] |
| A phone | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 027-office-ryan-375-record-job-one-off-sprin [A-phone] |
| A phone | Total $145 | 145 | (none above) |  | no rows found | 027-office-ryan-375-record-job-one-off-sprin [A-phone] |
| A phone | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 028-office-ryan-375-record-job-one-off-sprin [A-phone] |
| A phone | Total $145 | 145 | (none above) |  | no rows found | 028-office-ryan-375-record-job-one-off-sprin [A-phone] |
| A phone | Season total $260 | 260 | 145 + 115 | 260 | match | 029-office-ryan-375-record-job-season-pass-s [A-phone] |
| A phone | Total $260 | 260 | (none above) |  | no rows found | 029-office-ryan-375-record-job-season-pass-s [A-phone] |
| A phone | Season total $260 | 260 | 145 + 115 | 260 | match | 030-office-ryan-375-record-job-season-pass-s [A-phone] |
| A phone | Total $260 | 260 | (none above) |  | no rows found | 030-office-ryan-375-record-job-season-pass-s [A-phone] |
| A phone | Total $145 | 145 | 0 |  | DIFFERS | 031-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | Total $145 | 145 | 0 |  | DIFFERS | 032-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | Total $145 | 145 | 0 |  | DIFFERS | 033-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| B desktop | Total $145 | 145 | 145 | 145 | match | 066-s9-pay-page.txt [B-desktop] |
| B desktop | Total $145 | 145 | 145 | 145 | match | 071-s9-pay-card-on-file.txt [B-desktop] |
| B desktop | Total $145 | 145 | 145 | 145 | match | 072-s9-pay-already-paid.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 081-s11-pass-april-first-screen.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 082-s11-pass-april-details.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 087-s11-pass-january-first-screen.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 088-s11-pass-january-details.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 092-s11-pass-july-first-screen.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 093-s11-pass-july-details.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 097-s11-pass-october-first-screen.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 098-s11-pass-october-details.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 103-s11-pass-december-first-screen.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 104-s11-pass-december-details.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 108-s11-pass-website-august-first-screen.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 109-s11-pass-website-august-details.txt [B-desktop] |
| B desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 124-s14-the-quote.txt [B-desktop] |
| B phone | Total $145 | 145 | 145 | 145 | match | 066-s9-pay-page.txt [B-phone] |
| B phone | Total $145 | 145 | 145 | 145 | match | 071-s9-pay-card-on-file.txt [B-phone] |
| B phone | Total $145 | 145 | 145 | 145 | match | 072-s9-pay-already-paid.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 081-s11-pass-april-first-screen.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 082-s11-pass-april-details.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 087-s11-pass-january-first-screen.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 088-s11-pass-january-details.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 092-s11-pass-july-first-screen.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 093-s11-pass-july-details.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 097-s11-pass-october-first-screen.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 098-s11-pass-october-details.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 103-s11-pass-december-first-screen.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 104-s11-pass-december-details.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 108-s11-pass-website-august-first-screen.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 109-s11-pass-website-august-details.txt [B-phone] |
| B phone | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 124-s14-the-quote.txt [B-phone] |
| C Ryan 1440 | Total $0 | 0 | (none above) |  | no rows found | 30-quote-page.txt [C-ryan-1440] |
| C Ryan 320 | Total $0 | 0 | (none above) |  | no rows found | 30-quote-page.txt [C-ryan-320] |
| C Ryan 375 | Total $0 | 0 | (none above) |  | no rows found | 30-quote-page.txt [C-ryan-375] |

### 4d. Home money strips (Today / Done / Ahead / Unpaid) as shown

| prototype | strip text | file |
|---|---|---|
| A desktop | Today’s money Today $695 Done $0 Ahead $695 Unpaid $0 | 001-office-ryan-1440-nav-home.txt [A-desktop] |

## 5. Dates

Weekday+date strings found: 551. Matching neither 2026 nor 2027: 4.

### 5a. Weekday/date mismatches

| prototype | date | years where that weekday matches | flag | line | file |
|---|---|---|---|---|---|
| A desktop | Fri, Oct 14 | none | WEEKDAY MISMATCH for 2026 and 2027 | The words customers read for the day of a visit, and the invoice reminder text. Placeholders: {first | 018-office-ryan-1440-settings-messages.txt [A-desktop] |
| A desktop | Friday, October 14 | none | WEEKDAY MISMATCH for 2026 and 2027 | The words customers read for the day of a visit, and the invoice reminder text. Placeholders: {first | 018-office-ryan-1440-settings-messages.txt [A-desktop] |
| A phone | Fri, Oct 14 | none | WEEKDAY MISMATCH for 2026 and 2027 | The words customers read for the day of a visit, and the invoice reminder text. Placeholders: {first | 044-office-ryan-375-settings-messages.txt [A-phone] |
| A phone | Friday, October 14 | none | WEEKDAY MISMATCH for 2026 and 2027 | The words customers read for the day of a visit, and the invoice reminder text. Placeholders: {first | 044-office-ryan-375-settings-messages.txt [A-phone] |

### 5b. Every distinct weekday+date string, per prototype, with the year(s) it is valid in

| prototype | date | valid years | count |
|---|---|---|---|
| A desktop | Fri, Nov 20 | 2026 | 11 |
| A desktop | Fri, Oct 14 | none | 1 |
| A desktop | Friday, October 14 | none | 1 |
| A desktop | Mon, May 3 | 2027 | 25 |
| A desktop | Mon, Nov 16 | 2026 | 7 |
| A desktop | Mon, Nov 23 | 2026 | 1 |
| A desktop | Mon, Nov 30 | 2026 | 1 |
| A desktop | Thu Nov 19 | 2026 | 1 |
| A desktop | Thu, Nov 19 | 2026 | 20 |
| A desktop | Thursday, November 12 | 2026 | 1 |
| A desktop | Tue, Nov 17 | 2026 | 3 |
| A desktop | Tue, Nov 24 | 2026 | 1 |
| A desktop | Tue, Oct 12 | 2027 | 2 |
| A desktop | Wed, Nov 18 | 2026 | 6 |
| A desktop | Wed, Nov 25 | 2026 | 1 |
| A desktop | Wednesday, November 18 | 2026 | 2 |
| A phone | Fri, Nov 20 | 2026 | 17 |
| A phone | Fri, Oct 14 | none | 1 |
| A phone | Friday, October 14 | none | 1 |
| A phone | Mon, May 3 | 2027 | 25 |
| A phone | Mon, Nov 16 | 2026 | 7 |
| A phone | Mon, Nov 23 | 2026 | 1 |
| A phone | Mon, Nov 30 | 2026 | 1 |
| A phone | Thu Nov 19 | 2026 | 1 |
| A phone | Thu, Nov 19 | 2026 | 27 |
| A phone | Thursday, November 12 | 2026 | 2 |
| A phone | Tue, Nov 17 | 2026 | 3 |
| A phone | Tue, Nov 24 | 2026 | 1 |
| A phone | Tue, Oct 12 | 2027 | 2 |
| A phone | Wed, Nov 18 | 2026 | 9 |
| A phone | Wed, Nov 25 | 2026 | 1 |
| B desktop | Fri, Apr 2 | 2027 | 1 |
| B desktop | Friday, April 16 | 2027 | 3 |
| B desktop | Friday, October 1 | 2027 | 1 |
| B desktop | Mon, Oct 4 | 2027 | 2 |
| B desktop | Monday, April 19 | 2027 | 1 |
| B desktop | Monday, April 26 | 2027 | 8 |
| B desktop | Monday, October 4 | 2027 | 1 |
| B desktop | Sunday, April 18 | 2027 | 3 |
| B desktop | Thu, Apr 29 | 2027 | 2 |
| B desktop | Thu, Apr 8 | 2027 | 7 |
| B desktop | Thu, Mar 18 | 2027 | 1 |
| B desktop | Thursday, April 15 | 2027 | 3 |
| B desktop | Thursday, April 29 | 2027 | 5 |
| B desktop | Thursday, April 8 | 2027 | 1 |
| B desktop | Thursday, October 14 | 2027 | 3 |
| B desktop | Tue, Apr 20 | 2027 | 1 |
| B desktop | Tue, Nov 3 | 2026 | 15 |
| B desktop | Tue, Oct 12 | 2027 | 2 |
| B desktop | Tue, Oct 5 | 2027 | 7 |
| B desktop | Tuesday, April 20 | 2027 | 10 |
| B desktop | Tuesday, April 27 | 2027 | 2 |
| B desktop | Tuesday, November 3 | 2026 | 1 |
| B desktop | Tuesday, October 5 | 2027 | 3 |
| B desktop | Wed, Apr 14 | 2027 | 1 |
| B desktop | Wed, Apr 28 | 2027 | 7 |
| B desktop | Wed, Oct 6 | 2027 | 6 |
| B desktop | Wednesday, April 28 | 2027 | 16 |
| B desktop | Wednesday, October 13 | 2027 | 1 |
| B phone | Fri, Apr 2 | 2027 | 1 |
| B phone | Friday, April 16 | 2027 | 3 |
| B phone | Friday, October 1 | 2027 | 1 |
| B phone | Mon, Oct 4 | 2027 | 2 |
| B phone | Monday, April 19 | 2027 | 1 |
| B phone | Monday, April 26 | 2027 | 8 |
| B phone | Monday, October 4 | 2027 | 1 |
| B phone | Sunday, April 18 | 2027 | 3 |
| B phone | Thu, Apr 29 | 2027 | 1 |
| B phone | Thu, Apr 8 | 2027 | 2 |
| B phone | Thursday, April 15 | 2027 | 3 |
| B phone | Thursday, April 29 | 2027 | 5 |
| B phone | Thursday, April 8 | 2027 | 1 |
| B phone | Thursday, October 14 | 2027 | 3 |
| B phone | Tue, Apr 20 | 2027 | 1 |
| B phone | Tue, Nov 3 | 2026 | 4 |
| B phone | Tue, Oct 5 | 2027 | 4 |
| B phone | Tuesday, April 20 | 2027 | 10 |
| B phone | Tuesday, April 27 | 2027 | 2 |
| B phone | Tuesday, November 3 | 2026 | 1 |
| B phone | Tuesday, October 5 | 2027 | 3 |
| B phone | Wed, Apr 14 | 2027 | 1 |
| B phone | Wed, Apr 28 | 2027 | 2 |
| B phone | Wed, Oct 6 | 2027 | 6 |
| B phone | Wednesday, April 28 | 2027 | 16 |
| B phone | Wednesday, October 13 | 2027 | 1 |
| C Aaron/tech 1440 | Fri, Nov 13 | 2026 | 6 |
| C Aaron/tech 1440 | Friday, November 13 | 2026 | 1 |
| C Aaron/tech 1440 | Monday, November 9 | 2026 | 1 |
| C Aaron/tech 1440 | Thursday, November 12 | 2026 | 9 |
| C Aaron/tech 1440 | Tuesday, April 28 | 2026 | 2 |
| C Aaron/tech 1440 | Tuesday, June 9 | 2026 | 4 |
| C Aaron/tech 1440 | Tuesday, November 10 | 2026 | 1 |
| C Aaron/tech 320 | Fri, Nov 13 | 2026 | 6 |
| C Aaron/tech 320 | Friday, November 13 | 2026 | 1 |
| C Aaron/tech 320 | Monday, November 9 | 2026 | 1 |
| C Aaron/tech 320 | Thursday, November 12 | 2026 | 9 |
| C Aaron/tech 320 | Tuesday, April 28 | 2026 | 2 |
| C Aaron/tech 320 | Tuesday, June 9 | 2026 | 4 |
| C Aaron/tech 320 | Tuesday, November 10 | 2026 | 1 |
| C Aaron/tech 375 | Fri, Nov 13 | 2026 | 6 |
| C Aaron/tech 375 | Friday, November 13 | 2026 | 1 |
| C Aaron/tech 375 | Monday, November 9 | 2026 | 1 |
| C Aaron/tech 375 | Thursday, November 12 | 2026 | 9 |
| C Aaron/tech 375 | Tuesday, April 28 | 2026 | 2 |
| C Aaron/tech 375 | Tuesday, June 9 | 2026 | 4 |
| C Aaron/tech 375 | Tuesday, November 10 | 2026 | 1 |
| C Ryan 1440 | Fri, Nov 13 | 2026 | 6 |
| C Ryan 1440 | Fri, Nov 20 | 2026 | 3 |
| C Ryan 1440 | Friday, November 13 | 2026 | 2 |
| C Ryan 1440 | Mon, May 3 | 2027 | 2 |
| C Ryan 1440 | Mon, Nov 16 | 2026 | 1 |
| C Ryan 1440 | Monday, November 9 | 2026 | 1 |
| C Ryan 1440 | Thu, Nov 19 | 2026 | 4 |
| C Ryan 1440 | Thursday, November 12 | 2026 | 9 |
| C Ryan 1440 | Tuesday, April 28 | 2026 | 3 |
| C Ryan 1440 | Tuesday, November 10 | 2026 | 1 |
| C Ryan 320 | Fri, Nov 13 | 2026 | 6 |
| C Ryan 320 | Fri, Nov 20 | 2026 | 3 |
| C Ryan 320 | Friday, November 13 | 2026 | 2 |
| C Ryan 320 | Mon, May 3 | 2027 | 2 |
| C Ryan 320 | Mon, Nov 16 | 2026 | 1 |
| C Ryan 320 | Monday, November 9 | 2026 | 1 |
| C Ryan 320 | Thu, Nov 19 | 2026 | 4 |
| C Ryan 320 | Thursday, November 12 | 2026 | 9 |
| C Ryan 320 | Tuesday, April 28 | 2026 | 3 |
| C Ryan 320 | Tuesday, November 10 | 2026 | 1 |
| C Ryan 375 | Fri, Nov 13 | 2026 | 6 |
| C Ryan 375 | Fri, Nov 20 | 2026 | 3 |
| C Ryan 375 | Friday, November 13 | 2026 | 2 |
| C Ryan 375 | Mon, May 3 | 2027 | 2 |
| C Ryan 375 | Mon, Nov 16 | 2026 | 1 |
| C Ryan 375 | Monday, November 9 | 2026 | 1 |
| C Ryan 375 | Thu, Nov 19 | 2026 | 4 |
| C Ryan 375 | Thursday, November 12 | 2026 | 9 |
| C Ryan 375 | Tuesday, April 28 | 2026 | 3 |
| C Ryan 375 | Tuesday, November 10 | 2026 | 1 |

### 5c. Stated 'today' and similar anchors

| prototype | line | file |
|---|---|---|
| A desktop | Today | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | Today’s money | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | Today’s jobs | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | 3 ahead today | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | 0 complete today | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | , today | 002-office-ryan-1440-nav-schedule.txt [A-desktop] |
| A desktop | Active	22 Pine St, Louisville	Today | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	5 Birch Ln, Erie	Today | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	14 Aspen Dr, Firestone	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	8 Willow Dr, Firestone	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Today	0 of 1 done | 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| A desktop | Reminded today | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| A desktop | 3. Today | 031-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A phone | Today | 001-office-ryan-375-nav-home.txt [A-phone] |
| A phone | Today's visits | 001-office-ryan-375-nav-home.txt [A-phone] |
| A phone | 2 ahead today | 001-office-ryan-375-nav-home.txt [A-phone] |
| A phone | 2 complete today | 001-office-ryan-375-nav-home.txt [A-phone] |
| A phone | , today | 002-office-ryan-375-nav-schedule.txt [A-phone] |
| A phone | Reminded today | 007-office-ryan-375-nav-invoices.txt [A-phone] |
| A phone | 3. Today | 026-office-ryan-375-record-job-one-off-sprin [A-phone] |
| B desktop | Today, 8:12 am | 029-s5-texts-top.txt [B-desktop] |
| B desktop | Today, 11:30 am | 029-s5-texts-top.txt [B-desktop] |
| B desktop | Today, 11:31 am | 029-s5-texts-top.txt [B-desktop] |
| B desktop | Today | 029-s5-texts-top.txt [B-desktop] |
| B phone | Today, 8:12 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today, 11:30 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today, 11:31 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today | 029-s5-texts-top.txt [B-phone] |
| C Ryan 1440 | Today | 02-activity.txt [C-ryan-1440] |
| C Ryan 1440 | Today's visits | 19-not-done-moved.txt [C-ryan-1440] |
| C Ryan 1440 | 1 ahead today | 19-not-done-moved.txt [C-ryan-1440] |
| C Ryan 1440 | 3 complete today | 19-not-done-moved.txt [C-ryan-1440] |
| C Ryan 1440 | 4 ahead today | 35-people-control.txt [C-ryan-1440] |
| C Ryan 1440 | 4 complete today | 35-people-control.txt [C-ryan-1440] |
| C Ryan 320 | Today | 02-activity.txt [C-ryan-320] |
| C Ryan 320 | Today's visits | 19-not-done-moved.txt [C-ryan-320] |
| C Ryan 320 | 1 ahead today | 19-not-done-moved.txt [C-ryan-320] |
| C Ryan 320 | 3 complete today | 19-not-done-moved.txt [C-ryan-320] |
| C Ryan 320 | 4 ahead today | 35-people-control.txt [C-ryan-320] |
| C Ryan 320 | 4 complete today | 35-people-control.txt [C-ryan-320] |
| C Ryan 375 | Today | 02-activity.txt [C-ryan-375] |
| C Ryan 375 | Today's visits | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 1 ahead today | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 3 complete today | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 4 ahead today | 35-people-control.txt [C-ryan-375] |
| C Ryan 375 | 4 complete today | 35-people-control.txt [C-ryan-375] |
| C Aaron/tech 1440 | Today | 02-activity.txt [C-tech-1440] |
| C Aaron/tech 1440 | Today's visits | 19-not-done-moved.txt [C-tech-1440] |
| C Aaron/tech 1440 | 1 ahead today | 19-not-done-moved.txt [C-tech-1440] |
| C Aaron/tech 1440 | 2 complete today | 19-not-done-moved.txt [C-tech-1440] |
| C Aaron/tech 1440 | Today, 2:45 pm, 312 Cherry Ave | 21-messages-thread.txt [C-tech-1440] |
| C Aaron/tech 320 | Today | 02-activity.txt [C-tech-320] |
| C Aaron/tech 320 | Today's visits | 19-not-done-moved.txt [C-tech-320] |
| C Aaron/tech 320 | 1 ahead today | 19-not-done-moved.txt [C-tech-320] |
| C Aaron/tech 320 | 2 complete today | 19-not-done-moved.txt [C-tech-320] |
| C Aaron/tech 320 | Today, 2:45 pm, 312 Cherry Ave | 21-messages-thread.txt [C-tech-320] |
| C Aaron/tech 375 | Today | 02-activity.txt [C-tech-375] |
| C Aaron/tech 375 | Today's visits | 19-not-done-moved.txt [C-tech-375] |
| C Aaron/tech 375 | 1 ahead today | 19-not-done-moved.txt [C-tech-375] |
| C Aaron/tech 375 | 2 complete today | 19-not-done-moved.txt [C-tech-375] |
| C Aaron/tech 375 | Today, 2:45 pm, 312 Cherry Ave | 21-messages-thread.txt [C-tech-375] |

### 5d. Blowout dated outside Sep to Nov; turn-on dated outside Apr 15 to May 31; invoice 'due' before 'sent'

| prototype | check | date | line | file |
|---|---|---|---|---|
| A desktop | turn-on | Apr 3 | INV-2026-0003	Hal Reed	Spring turn-on	$145	Apr 3 | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| A desktop | blowout | May 21 | The words customers read for the day of a visit, and the invoice reminder text. Placeholders: {first | 018-office-ryan-1440-settings-messages.txt [A-desktop] |
| A desktop | turn-on | Mar 20 | Spring turn-on for Hal Reed · Sent Mar 20 | 036-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | turn-on | Nov 17 | Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17. Pay online: trailhe | 036-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | turn-on | Mar 20 | Spring turn-on for Hal Reed · Sent Mar 20 | 037-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | turn-on | Nov 17 | Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17. Pay online: trailhe | 037-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | turn-on | Apr 3 | Trailhead: a reminder that your $145 invoice for the spring turn-on was due Apr 3. Pay here: trailhe | 037-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | turn-on | Mar 20 | Spring turn-on for Hal Reed · Sent Mar 20 | 038-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | turn-on | Nov 17 | Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17. Pay online: trailhe | 038-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A phone | turn-on | Mar 20 | Spring turn-on for Hal Reed · Sent Mar 20 | 031-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | turn-on | Nov 17 | Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17. Pay online: trailhe | 031-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | turn-on | Mar 20 | Spring turn-on for Hal Reed · Sent Mar 20 | 032-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | turn-on | Nov 17 | Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17. Pay online: trailhe | 032-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | turn-on | Apr 3 | Trailhead: a reminder that your $145 invoice for the spring turn-on was due Apr 3. Pay here: trailhe | 032-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | turn-on | Mar 20 | Spring turn-on for Hal Reed · Sent Mar 20 | 033-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | turn-on | Nov 17 | Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17. Pay online: trailhe | 033-office-ryan-375-record-invoice-inv-2026- [A-phone] |
| A phone | blowout | May 21 | The words customers read for the day of a visit, and the invoice reminder text. Placeholders: {first | 044-office-ryan-375-settings-messages.txt [A-phone] |

Past dates shown as upcoming cannot be decided from text alone: compare 5c's 'today' with 5b by hand, per prototype.

## 6. Navigation labels

| where | labels in order |
|---|---|
| A desktop sidebar order | Home > Schedule > Customers > Requests > 2 new > Quotes > 2 waiting > Jobs > Invoices > 4 past due > Reports > Settings |
| A-desktop nav (DOM) | {"sidebar":["Home","Schedule","Customers","Requests 2 new 2","Quotes 2 waiting 2","Jobs","Invoices 4 past due 4","Reports","Settings"]} |
| A-phone nav (DOM) | {"tabBar":["My day","Schedule","Customers","Jobs","2 new requests 2 More"],"moreSheet":["Requests 2 new 2","Quotes 2 waiting 2","Invoices 4 past due 4","Reports","Settings","Close"]} |
| C-ryan-375 tab bar (DOM) | {"tabBar":["Home","Schedule","Search","2 waiting 2 Messages"],"moreSheet":["Notifications","Sign out","Close"]} |
| C-tech-375 tab bar (DOM) | {"tabBar":["Home","Schedule","Search","1 waiting 1 Messages"],"moreSheet":["Notifications","Sign out","Close"]} |

Title shown after each nav click (A, first line after the story shell's 'Start over'):

| prototype | nav label clicked | title shown | same? |
|---|---|---|---|
| A desktop | Home | Today | DIFFERENT |
| A desktop | Schedule | Schedule | same |
| A desktop | Customers | Customers | same |
| A desktop | Requests | Requests | same |
| A desktop | Quotes | Quotes | same |
| A desktop | Jobs | Jobs | same |
| A desktop | Invoices | Invoices | same |
| A desktop | Reports | Reports | same |
| A desktop | Settings | Settings | same |
| A phone | Home | Ryan, your own visits | DIFFERENT |
| A phone | Schedule | Schedule | same |
| A phone | Customers | Customers | same |
| A phone | Requests | Requests | same |
| A phone | Quotes | Quotes | same |
| A phone | Jobs | Jobs | same |
| A phone | Invoices | Invoices | same |
| A phone | Reports | Reports | same |
| A phone | Settings | Settings | same |

Record pages: the first lines of the page (back/crumb labels and title) after opening from a list:

| prototype | opened | first lines | file |
|---|---|---|---|
| A desktop | record customer (Andrea Dalton) | Search \| ⌘K \| Prototype \| · \| Customers \| › \| Andrea Dalton \| Start over | 020-office-ryan-1440-record-customer-andrea- [A-desktop] |
| A desktop | record customer, season pass holder (Dale Whitaker) | Search \| ⌘K \| Prototype \| · \| Customers \| › \| Dale Whitaker \| Start over | 023-office-ryan-1440-record-customer-season- [A-desktop] |
| A desktop | record request (Rosa Delgado) | Search \| ⌘K \| Prototype \| · \| Requests \| › \| Request from Rosa Delgado \| Start over | 026-office-ryan-1440-record-request-rosa-del [A-desktop] |
| A desktop | record quote (Q-2026-0007) | Search \| ⌘K \| Prototype \| · \| Quotes \| › \| Q-2026-0007 \| Start over | 028-office-ryan-1440-record-quote-q-2026-000 [A-desktop] |
| A desktop | record job, one-off (Sprinkler repair) | Search \| ⌘K \| Prototype \| · \| Jobs \| › \| Sprinkler repair \| Start over | 031-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | record job, Season Pass (Season Pass TH-2026-0021) | Search \| ⌘K \| Prototype \| · \| Jobs \| › \| Season Pass 2026 \| Start over | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | record invoice (INV-2026-0003) | Search \| ⌘K \| Prototype \| · \| Invoices \| › \| INV-2026-0003 \| Start over | 036-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A phone | record customer (Andrea Dalton) | ‹ \| Customers \| Andrea Dalton \| Active \| Season Pass 2027 \| Customer since Apr 2026 · 480 Briggs St, Erie \| New job \| Next visit | 016-office-ryan-375-record-customer-andrea-d [A-phone] |
| A phone | record customer, season pass holder (Dale Whitaker) | ‹ \| Customers \| Dale Whitaker \| Active \| Season Pass 2027 \| Customer since Mar 2026 · 212 Main St, Lafayette \| New job \| Next visit | 018-office-ryan-375-record-customer-season-p [A-phone] |
| A phone | record request (Rosa Delgado) | ‹ \| Requests \| Request from Rosa Delgado \| Seen \| Christmas lights · Came in Nov 18 at 9:02 am \| Send a quote \| Came in \| 1 hour ago | 020-office-ryan-375-record-request-rosa-delg [A-phone] |
| A phone | record quote (Q-2026-0007) | ‹ \| Quotes \| Q-2026-0007 \| Sent \| Christmas lights for Beth Orr · From a request \| Send a quote reminder \| Total \| $1,200 | 023-office-ryan-375-record-quote-q-2026-0007 [A-phone] |
| A phone | record job, one-off (Sprinkler repair) | Flow \| 1. Schedule \| 2. Scheduled \| 3. Today \| 4. Active \| 5. Complete \| 6. Billed \| ‹ | 026-office-ryan-375-record-job-one-off-sprin [A-phone] |
| A phone | record job, Season Pass (Season Pass TH-2026-0021) | Prototype only: this job in each state. \| As the list has it \| Both ahead \| One done \| Both done \| Pass canceled \| Return visit \| ‹ | 029-office-ryan-375-record-job-season-pass-s [A-phone] |
| A phone | record invoice (INV-2026-0003) | ‹ \| Invoices \| INV-2026-0003 \| Past due \| Spring turn-on for Hal Reed · Sent Mar 20 \| Send a payment reminder \| Amount \| $145 | 031-office-ryan-375-record-invoice-inv-2026- [A-phone] |

## 8. Measurements per prototype (from Part 1)

| group | screens | overflowX (elements) | screens with overflowX | clipped | small targets (<44) | unnamed | console/network errors | empty headings | duplicate consecutive headings |
|---|---|---|---|---|---|---|---|---|---|
| A desktop | 47 | 46 | 16 | 25 | 0 | 12 | 0 | 0 | 0 |
| A phone | 45 | 212 | 44 | 27 | 208 | 8 | 0 | 0 | 0 |
| B phone | 158 | 98 | 19 | 16 | 256 | 0 | 0 | 0 | 0 |
| B desktop | 158 | 44 | 11 | 16 | 0 | 0 | 0 | 0 | 0 |
| C ryan 375 | 35 | 47 | 20 | 9 | 25 | 29 | 0 | 8 | 0 |
| C tech 375 | 34 | 52 | 21 | 11 | 24 | 40 | 0 | 11 | 0 |
| C ryan 320 | 35 | 51 | 23 | 9 | 48 | 29 | 0 | 8 | 0 |
| C tech 320 | 34 | 54 | 23 | 11 | 47 | 40 | 0 | 11 | 0 |
| C ryan 1440 | 35 | 45 | 20 | 9 | 0 | 29 | 1 | 8 | 0 |
| C tech 1440 | 34 | 52 | 21 | 11 | 0 | 40 | 1 | 11 | 0 |

### 8. Worst 20 screens by overflow

| group | step | count | first examples | file |
|---|---|---|---|---|
| A phone | nav Settings | 31 | spill button#_r_q_[data-slot=checkbox] "Ryan Garner takes visits" ; spill div.flex.flex-col "Mon" ; spill button#person_ryan-mon[data-slot=checkbox] "Mon for Ryan Garner" | 009-office-ryan-375-nav-settings.jpg |
| A phone | Settings, Services | 25 | spill button#_r_2h_[data-slot=checkbox] "Spring turn-on & system check taxable" ; spill button#_r_2i_[data-slot=checkbox] "Spring turn-on & system check active" ; spill button#_r_33_[data-slot=checkbox] "Mid-season inspe | 042-office-ryan-375-settings-services.jpg |
| A phone | Schedule, Unscheduled panel | 10 | spill div "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div[data-slot=schedule-prototype] "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div.min-w-0 "Schedule" | 013-office-ryan-375-schedule-unscheduled-panel.jpg |
| A phone | record job, Season Pass (Season Pass TH-2026-0021) | 10 | spill div "Prototype only: this job in each state. As the list has it B" ; spill div[data-slot=walk-situations] "Prototype only: this job in each state. As the list has it B" ; spill article[data-slot=record-page] "‹ Job | 029-office-ryan-375-record-job-season-pass-season-pass-th-2026-0021-.jpg |
| A phone | record job, Season Pass (Season Pass TH-2026-0021) | 10 | spill div "Prototype only: this job in each state. As the list has it B" ; spill div[data-slot=walk-situations] "Prototype only: this job in each state. As the list has it B" ; spill article[data-slot=record-page] "‹ Job | 030-office-ryan-375-record-job-season-pass-season-pass-th-2026-0021-mo.jpg |
| A phone | Schedule, Map panel | 9 | spill div "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div[data-slot=schedule-prototype] "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div.min-w-0 "Schedule" | 014-office-ryan-375-schedule-map-panel.jpg |
| A phone | nav Schedule | 8 | spill div "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div[data-slot=schedule-prototype] "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div.min-w-0 "Schedule" | 002-office-ryan-375-nav-schedule.jpg |
| A phone | Schedule, People menu | 8 | spill div "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div[data-slot=schedule-prototype] "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div.min-w-0 "Schedule" | 015-office-ryan-375-schedule-people-menu.jpg |
| A phone | visit from Schedule | 8 | spill div "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div[data-slot=schedule-prototype] "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div.min-w-0 "Schedule" | 034-office-ryan-375-visit-from-schedule.jpg |
| A phone | visit from Schedule | 8 | spill div "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div[data-slot=schedule-prototype] "Schedule Week of Nov 16 Week Day Month List 2 3 16 Mon 17 Tu" ; spill div.min-w-0 "Schedule" | 040-office-ryan-375-visit-from-schedule.jpg |
| C tech 1440 | home | 8 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" | 01-home.jpg |
| C tech 320 | home | 8 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" | 01-home.jpg |
| C tech 375 | home | 8 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" | 01-home.jpg |
| C tech 1440 | back-home | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 04-back-home.jpg |
| C tech 1440 | more | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 05-more.jpg |
| C tech 1440 | home-again | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 08-home-again.jpg |
| C tech 320 | back-home | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 04-back-home.jpg |
| C tech 320 | more | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 05-more.jpg |
| C tech 320 | home-again | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 08-home-again.jpg |
| C tech 375 | back-home | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 04-back-home.jpg |

### 8. Worst 20 screens by ellipsis-clipped text

| group | step | count | first examples | file |
|---|---|---|---|---|
| A phone | record job, Season Pass (Season Pass TH-2026-0021) | 5 | span.block.text-muted-foreground "Mon, May 3 · Ryan · Done at 9:15 am" ; input.sr-only "" ; span.block.text-muted-foreground "Tue, Oct 12 · Ryan · Done at 9:15 am" | 029-office-ryan-375-record-job-season-pass-season-pass-th-2026-0021-.jpg |
| A phone | record job, Season Pass (Season Pass TH-2026-0021) | 5 | span.block.text-muted-foreground "Mon, May 3 · Ryan · Done at 9:15 am" ; input.sr-only "" ; span.block.text-muted-foreground "Tue, Oct 12 · Ryan · Done at 9:15 am" | 030-office-ryan-375-record-job-season-pass-season-pass-th-2026-0021-mo.jpg |
| A desktop | record customer (Andrea Dalton) | 3 | span.block.truncate "Invoice INV-2026-0042: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day before." ; span.block.truncate "Your Season | 020-office-ryan-1440-record-customer-andrea-dalton-.jpg |
| A desktop | record customer (Andrea Dalton) > primary "Send a  | 3 | span.block.truncate "Invoice INV-2026-0042: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day before." ; span.block.truncate "Your Season | 021-office-ryan-1440-record-customer-andrea-dalton-primary-send-a-messa.jpg |
| A desktop | record customer (Andrea Dalton) > More menu | 3 | span.block.truncate "Invoice INV-2026-0042: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day before." ; span.block.truncate "Your Season | 022-office-ryan-1440-record-customer-andrea-dalton-more-menu.jpg |
| A phone | record customer (Andrea Dalton) | 3 | span.block.truncate "Invoice INV-2026-0042: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day before." ; span.block.truncate "Your Season | 016-office-ryan-375-record-customer-andrea-dalton-.jpg |
| A phone | record customer (Andrea Dalton) > More menu | 3 | span.block.truncate "Invoice INV-2026-0042: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day before." ; span.block.truncate "Your Season | 017-office-ryan-375-record-customer-andrea-dalton-more-menu.jpg |
| A desktop | record job, Season Pass (Season Pass TH-2026-0021) | 2 | input.sr-only "" ; span.block.truncate "Your Season Pass is reserved: TH-2026-0021" | 034-office-ryan-1440-record-job-season-pass-season-pass-th-2026-0021-.jpg |
| A desktop | record job, Season Pass (Season Pass TH-2026-0021) | 2 | input.sr-only "" ; span.block.truncate "Your Season Pass is reserved: TH-2026-0021" | 035-office-ryan-1440-record-job-season-pass-season-pass-th-2026-0021-mo.jpg |
| A desktop | record invoice (INV-2026-0003) | 2 | span.block.truncate "Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17." ; span.block.truncate "Invoice INV-2026-0003: $145 for your spring turn-on at 41 Cottonwood Dr" | 036-office-ryan-1440-record-invoice-inv-2026-0003-.jpg |
| A desktop | record invoice (INV-2026-0003) > primary "Send a p | 2 | span.block.truncate "Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17." ; span.block.truncate "Invoice INV-2026-0003: $145 for your spring turn-on at 41 Cottonwood Dr" | 037-office-ryan-1440-record-invoice-inv-2026-0003-primary-send-a-paymen.jpg |
| A desktop | record invoice (INV-2026-0003) > More menu | 2 | span.block.truncate "Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17." ; span.block.truncate "Invoice INV-2026-0003: $145 for your spring turn-on at 41 Cottonwood Dr" | 038-office-ryan-1440-record-invoice-inv-2026-0003-more-menu.jpg |
| A phone | record invoice (INV-2026-0003) | 2 | span.block.truncate "Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17." ; span.block.truncate "Invoice INV-2026-0003: $145 for your spring turn-on at 41 Cottonwood Dr" | 031-office-ryan-375-record-invoice-inv-2026-0003-.jpg |
| A phone | record invoice (INV-2026-0003) > primary "Send a p | 2 | span.block.truncate "Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17." ; span.block.truncate "Invoice INV-2026-0003: $145 for your spring turn-on at 41 Cottonwood Dr" | 032-office-ryan-375-record-invoice-inv-2026-0003-primary-send-a-paymen.jpg |
| A phone | record invoice (INV-2026-0003) > More menu | 2 | span.block.truncate "Hi Hal, a reminder that your $145 invoice for the spring turn-on was due Nov 17." ; span.block.truncate "Invoice INV-2026-0003: $145 for your spring turn-on at 41 Cottonwood Dr" | 033-office-ryan-375-record-invoice-inv-2026-0003-more-menu.jpg |
| A desktop | record customer, season pass holder (Dale Whitaker | 1 | span.block.truncate "Your Season Pass is reserved: TH-2027-0011" | 023-office-ryan-1440-record-customer-season-pass-holder-dale-whitaker-.jpg |
| A desktop | record customer, season pass holder (Dale Whitaker | 1 | span.block.truncate "Your Season Pass is reserved: TH-2027-0011" | 024-office-ryan-1440-record-customer-season-pass-holder-dale-whitaker-p.jpg |
| A desktop | record customer, season pass holder (Dale Whitaker | 1 | span.block.truncate "Your Season Pass is reserved: TH-2027-0011" | 025-office-ryan-1440-record-customer-season-pass-holder-dale-whitaker-m.jpg |
| A desktop | record job, one-off (Sprinkler repair) | 1 | input.sr-only "" | 031-office-ryan-1440-record-job-one-off-sprinkler-repair-.jpg |
| A desktop | record job, one-off (Sprinkler repair) > primary " | 1 | input.sr-only "" | 032-office-ryan-1440-record-job-one-off-sprinkler-repair-primary-schedu.jpg |

### 8. Worst 20 screens by targets under 44x44 (phone widths)

| group | step | count | first examples | file |
|---|---|---|---|---|
| A phone | Settings, Services | 121 | Skip to content 1x1 ; Move Inspect the backflow preventer up 32x44 ; Move Inspect the backflow preventer down 32x44 | 042-office-ryan-375-settings-services.jpg |
| B phone | 8 reschedule sheet opened | 32 | 1 42x44 ; 2 42x44 ; 3 42x44 | 046-s8-reschedule-sheet-opened.jpg |
| B phone | 8 reschedule Thursday April 29 1:30 pm chosen | 32 | 1 42x44 ; 2 42x44 ; 3 42x44 | 047-s8-reschedule-thursday-april-29-1-30-pm-chosen.jpg |
| C ryan 320 | not-done-pick-day | 24 | 8 41x44 ; 9 41x44 ; 10 41x44 | 18-not-done-pick-day.jpg |
| C tech 320 | not-done-pick-day | 24 | 8 41x44 ; 9 41x44 ; 10 41x44 | 18-not-done-pick-day.jpg |
| A phone | record job, Season Pass (Season Pass TH-2026-0021) | 20 | Skip to content 1x1 ; As the list has it 112x36 ; Both ahead 89x36 | 029-office-ryan-375-record-job-season-pass-season-pass-th-2026-0021-.jpg |
| A phone | nav Settings | 18 | Skip to content 1x1 ; Add person 133x40 ; Ryan Garner takes visits 16x16 | 009-office-ryan-375-nav-settings.jpg |
| A phone | record job, one-off (Sprinkler repair) | 14 | Skip to content 1x1 ; ‹ Jobs 42x44 ; Edit 23x44 | 026-office-ryan-375-record-job-one-off-sprinkler-repair-.jpg |
| B phone | 5 texts top | 8 | trailheadirrigation.com/v/ab12 192x24 ; trailheadirrigation.com/v/ab12 192x24 ; trailheadirrigation.com/v/ab12 192x24 | 029-s5-texts-top.jpg |
| B phone | 5 texts bottom | 8 | trailheadirrigation.com/v/ab12 192x24 ; trailheadirrigation.com/v/ab12 192x24 ; trailheadirrigation.com/v/ab12 192x24 | 030-s5-texts-bottom.jpg |
| B phone | 13 details | 8 | Save your details 139x40 ; text us 40x44 ; Save preferences 139x40 | 119-s13-details.jpg |
| B phone | 13 details, lower | 8 | Save your details 139x40 ; text us 40x44 ; Save preferences 139x40 | 120-s13-details-lower.jpg |
| B phone | 10 receipt with a card | 7 | Card 48x32 ; Check 57x32 ; Cash 50x32 | 075-s10-receipt-with-a-card.jpg |
| B phone | 13 details pass holder | 7 | Save your details 139x40 ; text us 40x44 ; Save preferences 139x40 | 121-s13-details-pass-holder.jpg |
| B phone | 10 receipt Check | 6 | Card 50x32 ; Check 55x32 ; Cash 50x32 | 076-s10-receipt-check.jpg |
| B phone | 10 receipt Cash | 6 | Card 50x32 ; Check 57x32 ; Cash 48x32 | 077-s10-receipt-cash.jpg |
| B phone | 10 receipt Venmo | 6 | Card 50x32 ; Check 57x32 ; Cash 50x32 | 078-s10-receipt-venmo.jpg |
| B phone | 10 receipt Refunded | 5 | Card 50x32 ; Check 57x32 ; Cash 50x32 | 079-s10-receipt-refunded.jpg |
| B phone | 10 receipt no photos | 5 | Card 50x32 ; Check 57x32 ; Cash 50x32 | 080-s10-receipt-no-photos.jpg |
| B phone | 12 pass just bought | 5 | Google 41x20 ; Cancel visit 66x36 ; Cancel visit 66x36 | 116-s12-pass-just-bought.jpg |

### 8. Worst 20 screens by controls with no accessible name

| group | step | count | first examples | file |
|---|---|---|---|---|
| C ryan 1440 | activity-row | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 03-activity-row.jpg |
| C ryan 1440 | on-my-way | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 09-on-my-way.jpg |
| C ryan 1440 | stop | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 10-stop.jpg |
| C ryan 1440 | open-a-stop | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 33-open-a-stop.jpg |
| C ryan 1440 | directions | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 34-directions.jpg |
| C ryan 320 | activity-row | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 03-activity-row.jpg |
| C ryan 320 | on-my-way | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 09-on-my-way.jpg |
| C ryan 320 | stop | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 10-stop.jpg |
| C ryan 320 | open-a-stop | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 33-open-a-stop.jpg |
| C ryan 320 | directions | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 34-directions.jpg |
| C ryan 375 | activity-row | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 03-activity-row.jpg |
| C ryan 375 | on-my-way | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 09-on-my-way.jpg |
| C ryan 375 | stop | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 10-stop.jpg |
| C ryan 375 | open-a-stop | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 33-open-a-stop.jpg |
| C ryan 375 | directions | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 34-directions.jpg |
| C tech 1440 | needs-action-row | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 07-needs-action-row.jpg |
| C tech 1440 | next-visit | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 16-next-visit.jpg |
| C tech 1440 | not-done | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 17-not-done.jpg |
| C tech 1440 | not-done-pick-day | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 18-not-done-pick-day.jpg |
| C tech 1440 | open-a-stop | 4 | button.flex.size-22 <button type="button" class="flex size-22 cursor-pointer flex-col item ; input.sr-only <input accept="image/*" capture="environment" class="sr-only" tabindex ; button.cursor-pointer.rounded-sm <button | 32-open-a-stop.jpg |

(73 aborted module or index.json fetches caused by the harness reloading the story were dropped from the error counts; the Storybook dev server's own 404 for vite-inject-mocker-entry.js is also excluded.)

### 8. Screens with console or network errors

| group | step | errors | file |
|---|---|---|---|
| C ryan 1440 | home | console: TestingLibraryElementError: Unable to find role="heading" and name "Good morning, Ryan"  Ignored nodes: comments, script, style <div   id="storybook-root" >   <div     class="flex min-h-scree | 01-home.jpg |
| C tech 1440 | home | console: TestingLibraryElementError: Unable to find an accessible element with the role "navigation" and name "Main"  Here are the accessible roles:    paragraph:    Name "":   <p     class="mb-2.5 ty | 01-home.jpg |

## 7. Controls that do nothing

### A-desktop: 400 controls pressed (cap 400); 9 changed nothing within 1 s; 12 external/tel/mailto/map/story-shell controls excluded; 10 not clickable

| screen | control | tag | href |
|---|---|---|---|
| nav Home | By job | button |  |
| nav Schedule | Today | button |  |
| nav Schedule | Week | button |  |
| nav Requests | Export 6 rows | button |  |
| nav Quotes | All 7 | button |  |
| nav Quotes | Export 7 rows | button |  |
| nav Invoices | Sent this month $874 6 invoices in November | button |  |
| nav Invoices | Export 12 rows | button |  |
| nav Settings | People | button |  |

### A-phone: 400 controls pressed (cap 400); 16 changed nothing within 1 s; 12 external/tel/mailto/map/story-shell controls excluded; 32 not clickable

| screen | control | tag | href |
|---|---|---|---|
| nav Home | Today | button |  |
| nav Home | Schedule | button |  |
| nav Schedule | Week | button |  |
| nav Schedule | 18 Wed , today | button |  |
| nav Schedule | Today | button |  |
| nav Schedule | Schedule | a | /admin/schedule |
| nav Customers | Customers | a | /admin/customers |
| nav Quotes | All 7 | button |  |
| nav Jobs | Jobs | a | /admin/jobs |
| nav Invoices | Sent this month $874 | button |  |
| Schedule, Day | Day | button |  |
| Schedule, Day | Schedule | a | /admin/schedule |
| Schedule, Month | Month | button |  |
| Schedule, Month | Schedule | a | /admin/schedule |
| Schedule, List | List | button |  |
| Schedule, List | Schedule | a | /admin/schedule |

### B-desktop: 332 controls pressed (cap 400); 52 changed nothing within 1 s; 19 external/tel/mailto/map/story-shell controls excluded; 0 not clickable

| screen | control | tag | href |
|---|---|---|---|
| step: Sign in | Sign in | button |  |
| step: Sign in | Email me a link | button |  |
| step: Nothing booked | Trailhead Lawn & Irrigation, your account | a | /account |
| step: Nothing booked | Home | a | /account |
| step: Book a visit | Back to the website | a | / |
| step: Book again | Back to the website | a | / |
| step: The texts and emails | trailheadirrigation.com/v/ab12 | button |  |
| step: The texts and emails | Messages | button |  |
| step: Home | Trailhead Lawn & Irrigation, your account | a | /account |
| step: Home | Home | a | /account |
| step: Your visits | Visits | a | /account/visits |
| step: Pay an invoice | Messages | button |  |
| step: Your receipt | Card | button |  |
| step: Your receipt | Print | button |  |
| step: Buy a Season Pass | 8 | button |  |
| step: Buy a Season Pass | No, just the two Spring turn-on and fall blowout | button |  |
| step: Buy a Season Pass | Back to the website | a | / |
| step: Your Season Pass | Season Pass | a | /account/pass |
| step: Details | Details | a | /account/details |
| step: Details | Update your card | button |  |
| step: Details | Text and email | button |  |
| step: A quote | With a $300 deposit | button |  |
| step: A quote | Messages | button |  |
| zero state: Nothing booked, new customer, April | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Nothing booked, new customer, April | Home | a | /account |
| zero state: Nothing booked, returning, October | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Nothing booked, returning, October | Home | a | /account |
| zero state: Nothing booked, January | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Nothing booked, January | Home | a | /account |
| zero state: Season Pass, every visit done | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Season Pass, every visit done | Home | a | /account |
| zero state: Nothing on offer | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Nothing on offer | Home | a | /account |
| zero state: No visits at all | Visits | a | /account/visits |
| zero state: Only past visits | Visits | a | /account/visits |
| zero state: A visit with no photos | Add photo | button |  |
| zero state: Never held a Season Pass | Season Pass | a | /account/pass |
| zero state: A receipt with no photos | Card | button |  |
| zero state: A receipt with no photos | Print | button |  |
| zero state: The search finds nothing | Back to the website | a | / |
| zero state: An address we do not serve | Continue | button |  |
| zero state: An address we do not serve | Back to the website | a | / |
| zero state: Repair turned off | Back to the website | a | / |
| zero state: No open day | Back to the website | a | / |
| zero state: Something went wrong | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Something went wrong | Home | a | /account |
| zero state: Something went wrong | Try again | button |  |
| zero state: Home loading | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Home loading | Home | a | /account |
| zero state: Visits loading | Visits | a | /account/visits |
| zero state: Season Pass loading | Season Pass | a | /account/pass |
| zero state: Details loading | Details | a | /account/details |

### B-phone: 323 controls pressed (cap 400); 55 changed nothing within 1 s; 19 external/tel/mailto/map/story-shell controls excluded; 0 not clickable

| screen | control | tag | href |
|---|---|---|---|
| step: Sign in | Sign in | button |  |
| step: Sign in | Email me a link | button |  |
| step: Nothing booked | Trailhead Lawn & Irrigation, your account | a | /account |
| step: Nothing booked | Home | a | /account |
| step: Book a visit | Sprinkler repair $145 · 2 hr | button |  |
| step: Book a visit | Rachio smart controller install From $350 · 2 hr | button |  |
| step: Book a visit | Back to the website | a | / |
| step: Book again | Back to the website | a | / |
| step: The texts and emails | trailheadirrigation.com/v/ab12 | button |  |
| step: The texts and emails | Messages | button |  |
| step: Home | Trailhead Lawn & Irrigation, your account | a | /account |
| step: Home | Home | a | /account |
| step: Your visits | Visits | a | /account/visits |
| step: Pay an invoice | Messages | button |  |
| step: Your receipt | Card | button |  |
| step: Your receipt | Print | button |  |
| step: Buy a Season Pass | 8 | button |  |
| step: Buy a Season Pass | No, just the two Spring turn-on and fall blowout | button |  |
| step: Buy a Season Pass | Back to the website | a | / |
| step: Your Season Pass | Season Pass | a | /account/pass |
| step: Details | Details | a | /account/details |
| step: Details | Update your card | button |  |
| step: Details | Text and email | button |  |
| step: A quote | With a $300 deposit | button |  |
| step: A quote | Messages | button |  |
| zero state: Nothing booked, new customer, April | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Nothing booked, new customer, April | Home | a | /account |
| zero state: Nothing booked, returning, October | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Nothing booked, returning, October | Home | a | /account |
| zero state: Nothing booked, January | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Nothing booked, January | Home | a | /account |
| zero state: Season Pass, every visit done | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Season Pass, every visit done | Home | a | /account |
| zero state: Nothing on offer | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Nothing on offer | Home | a | /account |
| zero state: No visits at all | Visits | a | /account/visits |
| zero state: Only past visits | Visits | a | /account/visits |
| zero state: A visit with no photos | Add photo | button |  |
| zero state: Never held a Season Pass | Season Pass | a | /account/pass |
| zero state: A receipt with no photos | Card | button |  |
| zero state: A receipt with no photos | Print | button |  |
| zero state: The search finds nothing | Back to the website | a | / |
| zero state: An address we do not serve | Continue | button |  |
| zero state: An address we do not serve | Back to the website | a | / |
| zero state: Repair turned off | Rachio smart controller install From $350 · 2 hr | button |  |
| zero state: Repair turned off | Back to the website | a | / |
| zero state: No open day | Back to the website | a | / |
| zero state: Something went wrong | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Something went wrong | Home | a | /account |
| zero state: Something went wrong | Try again | button |  |
| zero state: Home loading | Trailhead Lawn & Irrigation, your account | a | /account |
| zero state: Home loading | Home | a | /account |
| zero state: Visits loading | Visits | a | /account/visits |
| zero state: Season Pass loading | Season Pass | a | /account/pass |
| zero state: Details loading | Details | a | /account/details |

### C-ryan-375: 172 controls pressed (cap 400); 9 changed nothing within 1 s; 0 external/tel/mailto/map/story-shell controls excluded; 44 not clickable

| screen | control | tag | href |
|---|---|---|---|
| Home | 8:30 am | div |  |
| Home | 3 11:45 am | div |  |
| Home | 4 2:30 pm | div |  |
| Home | 5 4 pm | div |  |
| Home | Home | button |  |
| tab Schedule | Today | button |  |
| tab Schedule | Schedule | button |  |
| tab Search | Search | button |  |
| tab Messages | 2 waiting 2 Messages | button |  |

### C-tech-375: 142 controls pressed (cap 400); 9 changed nothing within 1 s; 0 external/tel/mailto/map/story-shell controls excluded; 34 not clickable

| screen | control | tag | href |
|---|---|---|---|
| Home | 2 11:30 am | div |  |
| Home | 3 12:30 pm | div |  |
| Home | 4 2:45 pm | div |  |
| Home | 5 3:45 pm | div |  |
| Home | Home | button |  |
| tab Schedule | Today | button |  |
| tab Schedule | Schedule | button |  |
| tab Search | Search | button |  |
| tab Messages | 1 waiting 1 Messages | button |  |
