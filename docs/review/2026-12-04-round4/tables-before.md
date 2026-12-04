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
| A-desktop | 149 |
| B-desktop | 168 |
| B-phone | 168 |
| C-ryan-320 | 35 |
| C-ryan-375 | 35 |
| C-tech-320 | 34 |
| C-tech-375 | 34 |

## 1. People

### 1a. Every two-word capitalised name seen (stoplist removes service, month, UI and street words; candidate list, not guaranteed people)

| name | mentions | screens | prototypes | example screens |
|---|---|---|---|---|
| Christopher Bishop | 77 | 69 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Amy Dawson | 67 | 50 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Paul Anderson | 63 | 50 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Bryan Foster | 50 | 46 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Nick Larson | 71 | 46 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Andrea Dalton | 58 | 45 | A,B,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 004-office-ryan-1440-nav-requests.txt [A-desktop] |
| Christopher Hayes | 41 | 37 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Cory Hayes | 39 | 37 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Chris Dawson | 35 | 33 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Megan Grant | 35 | 33 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Josh Keller | 33 | 31 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Greg Olsen | 25 | 21 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Dana Cho | 25 | 20 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| Ravi Shah | 28 | 20 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| Nora Quinn | 22 | 19 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Dale Whitaker | 34 | 19 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Hal Reed | 23 | 17 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Ana Ruiz | 27 | 16 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Jair Owens | 17 | 15 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Paul Vance | 17 | 15 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Marcus Bell | 17 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Reese Holloway | 17 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Joe Alvarez | 17 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Sam Ortiz | 17 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Priya Shah | 17 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Tom Becker | 17 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Beth Orr | 18 | 13 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Lindsey Coleman | 15 | 13 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Andy Larson | 15 | 13 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Ricky Keller | 15 | 13 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Kelly Nolan | 15 | 13 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Ivy Lund | 14 | 12 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Owen Pratt | 12 | 10 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Gus Pratt | 10 | 9 | A,C | 006-office-ryan-1440-nav-jobs.txt [A-desktop]; 091-office-ryan-1440-sweep-jobs-18-fall-blow [A-desktop] |
| Hunter Pro | 8 | 8 | A,B | 061-office-ryan-1440-sweep-customers-24-rees [A-desktop]; 064-office-ryan-1440-sweep-customers-27-greg [A-desktop] |
| Abby Reed | 6 | 6 | C | 20-messages-tab.txt [C-ryan-320]; 21-messages-thread.txt [C-ryan-320] |
| Priya Nair | 5 | 4 | A | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 041-office-ryan-1440-sweep-customers-4-priya [A-desktop] |
| Rosa Delgado | 10 | 4 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 026-office-ryan-1440-record-request-rosa-del [A-desktop] |
| Kevin Marsh | 4 | 2 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 135-office-ryan-1440-sweep-requests-3-kevin- [A-desktop] |
| Tom Ellis | 4 | 2 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 136-office-ryan-1440-sweep-requests-4-tom-el [A-desktop] |
| Ben Harlan | 4 | 2 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 137-office-ryan-1440-sweep-requests-5-ben-ha [A-desktop] |
| Rain Bird | 2 | 2 | A | 062-office-ryan-1440-sweep-customers-25-joe- [A-desktop]; 067-office-ryan-1440-sweep-customers-30-priy [A-desktop] |
| Katie Baker | 2 | 2 | C | 20-messages-tab.txt [C-ryan-320]; 20-messages-tab.txt [C-ryan-375] |

### 1b. Same first name with more than one surname (possible same role under different names)

| first name | full names | prototypes per name |
|---|---|---|
| Priya | Priya Nair / Priya Shah | Priya Nair: A; Priya Shah: A,C |
| Christopher | Christopher Hayes / Christopher Bishop | Christopher Hayes: A,C; Christopher Bishop: A,C |
| Paul | Paul Anderson / Paul Vance | Paul Anderson: A,C; Paul Vance: A,C |
| Tom | Tom Becker / Tom Ellis | Tom Becker: A,C; Tom Ellis: A |

### 1c. Staff names: prototypes and screens

| staff name | A | B | C | example |
|---|---|---|---|---|
| Ryan Garner | 40 | 0 | 14 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Ryan | 149 | 84 | 33 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Aaron Lee | 29 | 0 | 14 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Aaron | 43 | 0 | 42 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Tech Two | 3 | 0 | 0 | 031-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| Second truck | 0 | 0 | 0 |  |
| Hannah Garner | 1 | 0 | 0 | 009-office-ryan-1440-nav-settings.txt [A-desktop] |
| Hannah | 5 | 0 | 0 | 009-office-ryan-1440-nav-settings.txt [A-desktop] |
| Hannahn.garner | 0 | 0 | 0 |  |

### 1d. Per customer name, every address, zone count and phone number on any screen that names them (screens are whole pages, so other people's addresses on the same screen also appear: treat as co-occurrence, with counts)

| customer | addresses (screens) | zone counts (screens) | phones (screens) |
|---|---|---|---|
| Abby Reed | 267 Meadowlark Ln (2); 312 Cherry Ave (2); 480 Briggs St (2); 100 Briggs St (2); 154 Aspen Ct (2); 206 Coal Creek Dr (2); 422 Coal Creek Dr (2); 588 Cherry Ave (2); 153 Weld County Rd (2); 792 Cherry Ave (2) |  | (970) 555-6143 (4) |
| Amy Dawson | 480 Briggs St (12); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (18); 208 Briggs St (16); 792 Cherry Ave (18); 422 Coal Creek Dr (16); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (49); 206 Coal Creek Dr (38); 153 Weld County Rd (32); 312 Cherry Ave (38); 365 Pine St (30); 418 Aspen Ct (12); 471 Meadowlark Ln (12); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-1000 (3); (970) 555-0123 (1) |
| Ana Ruiz | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (14); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 00 Willow Dr (1); 30 Birch Ln (1); 00 Weld County Rd (1); 30 Aspen Ct (1); 00 Briggs St (1); 45 Cherry Ave (1); 00 Coal Creek Dr (1); 30 Coal Creek Dr (1); 30 Weld County Rd (1); 45 Pine St (1); 00 Pine St (1); 00 Aspen Ct (1); 00 Meadowlark Ln (1) |  | (970) 555-0138 (4); (970) 555-0123 (1) |
| Andrea Dalton | 480 Briggs St (44); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (12); 208 Briggs St (10); 792 Cherry Ave (12); 422 Coal Creek Dr (12); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (12); 206 Coal Creek Dr (12); 153 Weld County Rd (12); 312 Cherry Ave (12); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 267 Meadowlark Ln (2); 588 Cherry Ave (2) | 8 (13) | (970) 555-0123 (21); (970) 692-7270 (10) |
| Andy Larson | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (12); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-3405 (2); (970) 555-0123 (1) |
| Beth Orr | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 77 Aspen Way (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 9 Laurel St (3); 33 Aspen Ct (8); 12 Elk Ct (3); 40 Hill St (3); 8 Willow Dr (3); 70 Ridge Rd (1) |  | (970) 555-0159 (5) |
| Bryan Foster | 480 Briggs St (12); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (29); 208 Briggs St (27); 792 Cherry Ave (45); 422 Coal Creek Dr (27); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (19); 206 Coal Creek Dr (33); 153 Weld County Rd (15); 312 Cherry Ave (15); 365 Pine St (11); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-3368 (2); (970) 555-0123 (1) |
| Chris Dawson | 480 Briggs St (12); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (32); 208 Briggs St (26); 792 Cherry Ave (28); 422 Coal Creek Dr (26); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (18); 206 Coal Creek Dr (24); 153 Weld County Rd (14); 312 Cherry Ave (14); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-1666 (2); (970) 555-0123 (1) |
| Christopher Bishop | 480 Briggs St (12); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (14); 208 Briggs St (14); 792 Cherry Ave (14); 422 Coal Creek Dr (12); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (38); 206 Coal Creek Dr (68); 153 Weld County Rd (40); 312 Cherry Ave (38); 365 Pine St (30); 418 Aspen Ct (12); 471 Meadowlark Ln (12); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-1074 (2); (970) 555-0123 (1) |
| Christopher Hayes | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (26); 208 Briggs St (36); 792 Cherry Ave (26); 422 Coal Creek Dr (24); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (16); 206 Coal Creek Dr (24); 153 Weld County Rd (12); 312 Cherry Ave (12); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-2332 (2); (970) 555-0123 (1) |
| Cory Hayes | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (30); 206 Coal Creek Dr (30); 153 Weld County Rd (24); 312 Cherry Ave (30); 365 Pine St (36); 418 Aspen Ct (12); 471 Meadowlark Ln (12); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-1185 (2); (970) 555-0123 (1) |
| Dale Whitaker | 480 Briggs St (10); 91 Main St (10); 212 Main St (18); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) | 6 (4) | (970) 555-0140 (8); (970) 555-0123 (1) |
| Dana Cho | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (15); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0171 (5); (970) 555-0123 (1) |
| Greg Olsen | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (14); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0165 (4); (970) 555-0123 (1) |
| Gus Pratt | 480 Briggs St (8); 9 Laurel St (8); 91 Main St (8); 212 Main St (8); 51 Shadow Ln (8); 22 Pine St (8); 7 Oak Ct (8); 5 Birch Ln (8); 14 Aspen Dr (8); 18 Cedar Way (8); 330 Elm Dr (8); 600 Hill Rd (8); 41 Cottonwood Dr (8); 9 Meadow Ln (8); 70 Ridge Rd (9); 12 Elk Ct (8); 8 Willow Dr (8); 154 Aspen Ct (8); 208 Briggs St (8); 792 Cherry Ave (8); 422 Coal Creek Dr (8); 105 Weld County Rd (8); 845 Pine St (8); 103 Main St (8); 852 Cherry Ave (8); 736 Briggs St (8); 100 Briggs St (8); 206 Coal Creek Dr (8); 153 Weld County Rd (8); 312 Cherry Ave (8); 365 Pine St (8); 418 Aspen Ct (8); 471 Meadowlark Ln (8); 77 Aspen Way (1); 33 Aspen Ct (1); 40 Hill St (1) |  | (970) 555-0164 (1); (970) 555-0123 (1) |
| Hal Reed | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (16); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0162 (6); (970) 555-0123 (1) |
| Hunter Pro | 51 Shadow Ln (1); 5 Birch Ln (1); 480 Briggs St (6) |  | (970) 555-0152 (1); (970) 555-0165 (1); (970) 692-7270 (6) |
| Ivy Lund | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (12); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0163 (2); (970) 555-0123 (1) |
| Jair Owens | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (12); 206 Coal Creek Dr (12); 153 Weld County Rd (12); 312 Cherry Ave (12); 365 Pine St (12); 418 Aspen Ct (14); 471 Meadowlark Ln (12); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-1222 (2); (970) 555-0123 (1) |
| Joe Alvarez | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (13); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0113 (3); (970) 555-0123 (1) |
| Josh Keller | 480 Briggs St (12); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (26); 208 Briggs St (24); 792 Cherry Ave (26); 422 Coal Creek Dr (30); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (16); 206 Coal Creek Dr (22); 153 Weld County Rd (12); 312 Cherry Ave (12); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-3738 (2); (970) 555-0123 (1) |
| Katie Baker | 267 Meadowlark Ln (2); 312 Cherry Ave (2); 480 Briggs St (2); 100 Briggs St (2); 154 Aspen Ct (2); 206 Coal Creek Dr (2); 422 Coal Creek Dr (2); 588 Cherry Ave (2); 153 Weld County Rd (2); 792 Cherry Ave (2) |  |  |
| Kelly Nolan | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (12); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-7808 (2); (970) 555-0123 (1) |
| Kevin Marsh | 18 Wren Ln (1) |  | (970) 555-0182 (1) |
| Lindsey Coleman | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (12); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-4145 (2); (970) 555-0123 (1) |
| Marcus Bell | 480 Briggs St (10); 91 Main St (13); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0188 (3); (970) 555-0123 (1) |
| Megan Grant | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (30); 208 Briggs St (30); 792 Cherry Ave (30); 422 Coal Creek Dr (28); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (17); 206 Coal Creek Dr (22); 153 Weld County Rd (13); 312 Cherry Ave (13); 365 Pine St (11); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-1851 (2); (970) 555-0123 (1) |
| Nick Larson | 480 Briggs St (12); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (14); 208 Briggs St (12); 792 Cherry Ave (14); 422 Coal Creek Dr (12); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (32); 206 Coal Creek Dr (32); 153 Weld County Rd (44); 312 Cherry Ave (32); 365 Pine St (24); 418 Aspen Ct (12); 471 Meadowlark Ln (12); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 00 Willow Dr (1); 30 Birch Ln (1); 00 Weld County Rd (1); 30 Aspen Ct (1); 00 Briggs St (1); 45 Cherry Ave (1); 00 Coal Creek Dr (1); 30 Coal Creek Dr (1); 30 Weld County Rd (1); 45 Pine St (1); 00 Pine St (1); 00 Aspen Ct (1); 00 Meadowlark Ln (1); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-1037 (5); (970) 555-0123 (1) |
| Nora Quinn | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (13); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 00 Willow Dr (1); 30 Birch Ln (1); 00 Weld County Rd (1); 30 Aspen Ct (1); 00 Briggs St (1); 45 Cherry Ave (1); 00 Coal Creek Dr (1); 30 Coal Creek Dr (1); 30 Weld County Rd (1); 45 Pine St (1); 00 Pine St (1); 00 Aspen Ct (1); 00 Meadowlark Ln (1) |  | (970) 555-0148 (3); (970) 555-0123 (1) |
| Owen Pratt | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 77 Aspen Way (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 9 Laurel St (3); 33 Aspen Ct (3); 12 Elk Ct (3); 40 Hill St (5); 8 Willow Dr (3); 70 Ridge Rd (1) |  | (970) 555-0166 (2) |
| Paul Anderson | 480 Briggs St (12); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (14); 208 Briggs St (12); 792 Cherry Ave (14); 422 Coal Creek Dr (12); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (42); 206 Coal Creek Dr (42); 153 Weld County Rd (32); 312 Cherry Ave (49); 365 Pine St (34); 418 Aspen Ct (12); 471 Meadowlark Ln (12); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-1148 (7); (970) 555-0123 (1) |
| Paul Vance | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (12); 206 Coal Creek Dr (12); 153 Weld County Rd (12); 312 Cherry Ave (12); 365 Pine St (12); 418 Aspen Ct (12); 471 Meadowlark Ln (14); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-1259 (2); (970) 555-0123 (1) |
| Priya Nair | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 77 Aspen Way (4); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 9 Laurel St (3); 33 Aspen Ct (3); 12 Elk Ct (3); 40 Hill St (3); 8 Willow Dr (3); 70 Ridge Rd (1) |  | (970) 555-0161 (1) |
| Priya Shah | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (13); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0167 (3); (970) 555-0123 (1) |
| Rain Bird | 22 Pine St (1); 330 Elm Dr (1) |  | (970) 555-0113 (1); (970) 555-0167 (1) |
| Ravi Shah | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (14); 70 Ridge Rd (8); 00 Willow Dr (1); 30 Birch Ln (1); 00 Weld County Rd (1); 30 Aspen Ct (1); 00 Briggs St (1); 45 Cherry Ave (1); 00 Coal Creek Dr (1); 30 Coal Creek Dr (1); 30 Weld County Rd (1); 45 Pine St (1); 00 Pine St (1); 00 Aspen Ct (1); 00 Meadowlark Ln (1) |  | (970) 555-0192 (4); (970) 555-0123 (1) |
| Reese Holloway | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (13); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0152 (3); (970) 555-0123 (1) |
| Ricky Keller | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (12); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-2887 (2); (970) 555-0123 (1) |
| Rosa Delgado | 212 Spruce Ct (3) |  | (970) 555-0166 (3) |
| Sam Ortiz | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (13); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (10); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0119 (3); (970) 555-0123 (1) |
| Tom Becker | 480 Briggs St (10); 91 Main St (10); 212 Main St (10); 77 Aspen Way (3); 41 Cottonwood Dr (10); 9 Meadow Ln (10); 154 Aspen Ct (10); 208 Briggs St (10); 792 Cherry Ave (10); 422 Coal Creek Dr (10); 105 Weld County Rd (10); 845 Pine St (10); 103 Main St (10); 852 Cherry Ave (10); 736 Briggs St (10); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (10); 22 Pine St (10); 7 Oak Ct (10); 5 Birch Ln (10); 14 Aspen Dr (10); 18 Cedar Way (10); 330 Elm Dr (10); 600 Hill Rd (13); 9 Laurel St (10); 33 Aspen Ct (3); 12 Elk Ct (10); 40 Hill St (3); 8 Willow Dr (10); 70 Ridge Rd (8) |  | (970) 555-0135 (3); (970) 555-0123 (1) |
| Tom Ellis | 64 Hollis Ct (1) |  | (970) 555-0133 (1) |

## 2. Time ranges and stale time words

Total range hits: 194. By kind: customer screen 0; staff screen, customer-facing text 0; staff screen 194.

| kind | prototype | match | line | file |
|---|---|---|---|---|
| staff screen | A desktop | 11:30 am to 12 pm | 11:30 am to 12 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 2:30 to 3 pm | 2:30 to 3 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 4 to 4:30 pm | 4 to 4:30 pm | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 8 to 8:30 am | 8 to 8:30 am | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 8:30 to 9 am | 8:30 to 9 am | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 10 to 10:30 am | 10 to 10:30 am | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| staff screen | A desktop | 2 to 4 pm | Mon, Nov 16, 2 to 4 pm | 009-office-ryan-1440-nav-settings.txt [A-desktop] |
| staff screen | A desktop | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm Cherry Ave | 010-office-ryan-1440-schedule-day.txt [A-desktop] |
| staff screen | A desktop | 12:30 to 2:30 pm | 12:30 to 2:30 pm Weld County Rd 5 | 010-office-ryan-1440-schedule-day.txt [A-desktop] |
| staff screen | A desktop | 9 to 9:30 am | Ravi Shah	Firestone	Fall blowout	Mon, Nov 9	9 to 9:30 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8:30 to 9 am | Greg Olsen	Erie	Fall blowout	Tue, Nov 10	8:30 to 9 am	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9 to 11 am | Nick Larson	Broomfield	Repair	Wed, Nov 11	9 to 11 am	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8 to 8:30 am | Amy Dawson	Erie	Fall blowout	Thu, Nov 12	8 to 8:30 am	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 11:45 am to 1:45 pm | Bryan Foster	Firestone	Repair	Thu, Nov 12	11:45 am to 1:45 pm	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8:30 to 9 am | Chris Dawson	Louisville	Fall blowout	Thu, Nov 12	8:30 to 9 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 11:30 am to 12 pm | Christopher Bishop	Erie	Fall blowout	Thu, Nov 12	11:30 am to 12 pm	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 10 to 10:30 am | Christopher Hayes	Longmont	Fall blowout	Thu, Nov 12	10 to 10:30 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 3:45 to 4:15 pm | Cory Hayes	Erie	Fall blowout	Thu, Nov 12	3:45 to 4:15 pm	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 4 to 4:30 pm | Josh Keller	Broomfield	Fall blowout	Thu, Nov 12	4 to 4:30 pm	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 2:30 to 3 pm | Megan Grant	Erie	Fall blowout	Thu, Nov 12	2:30 to 3 pm	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 12:30 to 2:30 pm | Nick Larson	Broomfield	Repair	Thu, Nov 12	12:30 to 2:30 pm	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 2:45 to 3:15 pm | Paul Anderson	Lafayette	Fall blowout	Thu, Nov 12	2:45 to 3:15 pm	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 12 to 2 pm | Andy Larson	Longmont	Repair	Fri, Nov 13	12 to 2 pm	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9 to 9:30 am | Jair Owens	Erie	Fall blowout	Fri, Nov 13	9 to 9:30 am	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9:30 to 10 am | Lindsey Coleman	Longmont	Fall blowout	Fri, Nov 13	9:30 to 10 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 11 am to 1 pm | Paul Vance	Erie	Repair	Fri, Nov 13	11 am to 1 pm	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 1 to 1:30 pm | Kelly Nolan	Broomfield	Fall blowout	Mon, Nov 16	1 to 1:30 pm	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 10 to 10:30 am | Nick Larson	Broomfield	Fall blowout	Mon, Nov 16	10 to 10:30 am	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8 to 8:30 am | Paul Anderson	Lafayette	Fall blowout	Mon, Nov 16	8 to 8:30 am	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 10:30 to 11 am | Ricky Keller	Firestone	Fall blowout	Mon, Nov 16	10:30 to 11 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9 to 11 am | Amy Dawson	Erie	Repair	Wed, Nov 18	9 to 11 am	Aaron Lee | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 8 to 10 am | Ryan Zimmer	Broomfield	Repair	Wed, Nov 18	8 to 10 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9 to 10 am | Dale Whitaker	Lafayette	Spring turn-on	Mon, May 3	9 to 10 am	Ryan Garner | 012-office-ryan-1440-schedule-list.txt [A-desktop] |
| staff screen | A desktop | 9:00 to 11:00 am | Wed, Nov 11, 9:00 to 11:00 am | 139-office-ryan-1440-visit-from-schedule.txt [A-desktop] |
| staff screen | A desktop | 9:00 to 9:30 am | Mon, Nov 9, 9:00 to 9:30 am | 140-office-ryan-1440-visit-from-schedule-a-d [A-desktop] |
| staff screen | A desktop | 9:45 to 11:45 am | Dropped. Thursday, Nov 12, Aaron, 9:45 to 11:45 am. Aaron has Coal Creek Dr at 11:30 am. | 142-office-ryan-1440-schedule-drag-a-visit-t [A-desktop] |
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
| staff screen | C Ryan 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 17-not-complete.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:30 am to 12 pm | 11:30 am to 12 pm | 18-not-done-pick-day.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 19-not-done-moved.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 8:30 to 9 am | 8:30 to 9 am | 30-quote-page.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 10 to 10:30 am | 10 to 10:30 am | 30-quote-page.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 30-quote-page.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 30-quote-page.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 4 to 4:30 pm | 4 to 4:30 pm | 30-quote-page.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 8:30 to 9 am | 8:30 to 9 am | 32-schedule-tab.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 10 to 10:30 am | 10 to 10:30 am | 32-schedule-tab.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 32-schedule-tab.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 2:30 to 3 pm | 2:30 to 3 pm | 32-schedule-tab.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 4 to 4:30 pm | 4 to 4:30 pm | 32-schedule-tab.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 8:30 to 9 am | 8:30 to 9 am | 33-open-a-stop.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 8:30 to 9 am | 8:30 to 9 am | 34-directions.txt [C-ryan-320] |
| staff screen | C Ryan 320 | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 35-people-control.txt [C-ryan-320] |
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
| staff screen | C Ryan 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 17-not-complete.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 18-not-done-pick-day.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 19-not-done-moved.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 32-schedule-tab.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 4 to 4:30 pm | 4 to 4:30 pm | 33-open-a-stop.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 4 to 4:30 pm | 4 to 4:30 pm | 34-directions.txt [C-ryan-375] |
| staff screen | C Ryan 375 | 2:30 to 3 pm | 2:30 to 3 pm | 35-people-control.txt [C-ryan-375] |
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
| staff screen | C Aaron/tech 320 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 17-not-complete.txt [C-tech-320] |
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
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 06-needs-line.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 06-needs-line.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 06-needs-line.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 06-needs-line.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 06-needs-line.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 07-needs-action-row.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 07-needs-action-row.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 07-needs-action-row.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 07-needs-action-row.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 07-needs-action-row.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 08-home-again.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 09-on-my-way.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 10-stop.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 16-next-visit.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 17-not-complete.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 18-not-done-pick-day.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 19-not-done-moved.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 28-job-page.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 31-schedule-tab.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 32-open-a-stop.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 33-directions.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 33-directions.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 33-directions.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 33-directions.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 33-directions.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 8 to 8:30 am | 8 to 8:30 am | 34-people-control.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 34-people-control.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 34-people-control.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 34-people-control.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 34-people-control.txt [C-tech-375] |

| phrase | A screens | B screens | C screens | examples |
|---|---|---|---|---|
| window | 5 | 0 | 0 | "Blowout window opens from October 5 to October 1" 009-office-ryan-1440-nav-settings.txt [A-desktop] \|\| "A visit whose window is open now or opens within this many days takes " 016-office-ryan-1440-settings-services.txt [A-desktop] \|\| "Blowout window opens from October 5 to October 1" 017-office-ryan-1440-settings-billing.txt [A-desktop] |
| We'll text you the time | 0 | 0 | 0 |  |
| tell you the day. (no 'and time') | 0 | 0 | 0 |  |
| Any time | 3 | 2 | 0 | "Any time" 075-office-ryan-1440-sweep-jobs-2-sprinkler- [A-desktop] \|\| "Any time" 088-office-ryan-1440-sweep-jobs-15-christmas [A-desktop] \|\| "Any time" 092-office-ryan-1440-sweep-jobs-19-christmas [A-desktop] |
| between N and N | 0 | 0 | 0 |  |
| Time window | 0 | 0 | 0 |  |

## 3. State words (screens containing the word, total occurrences)

| word | A desktop | A phone | B | C |
|---|---|---|---|---|
| Done | 0 screens / 0 | 0 screens / 0 | 31 screens / 44 (e.g. 006-s2-empty-home-returning-october.txt [B-desktop]) | 2 screens / 2 (e.g. 35-people-control.txt [C-ryan-320]) |
| Complete / Completed | 88 screens / 284 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 8 screens / 8 (e.g. 005-s2-empty-home-new-customer-april.txt [B-desktop]) | 48 screens / 102 (e.g. 01-home.txt [C-ryan-320]) |
| Late | 50 screens / 53 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 16 screens / 60 (e.g. 094-s11-pass-january-preferences.txt [B-desktop]) | 9 screens / 9 (e.g. 06-needs-line.txt [C-ryan-320]) |
| Past its window | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Past due | 149 screens / 261 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 2 screens / 3 (e.g. 037-s6-home-invoice-past-due.txt [B-desktop]) | 2 screens / 8 (e.g. 27-search-chip-jobs.txt [C-ryan-320]) |
| Overdue | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Unpaid | 113 screens / 214 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 14 screens / 14 (e.g. 007-s2-empty-home-invoice-waiting.txt [B-desktop]) | 23 screens / 35 (e.g. 01-home.txt [C-ryan-320]) |
| Owed | 1 screens / 1 (e.g. 087-office-ryan-1440-sweep-jobs-14-sprinkler [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Canceled | 48 screens / 57 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 0 screens / 0 | 6 screens / 14 (e.g. 034-s6-home-visit-canceled.txt [B-desktop]) | 2 screens / 2 (e.g. 27-search-chip-jobs.txt [C-ryan-320]) |
| Cancelled | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| stop / stops | 5 screens / 10 (e.g. 018-office-ryan-1440-settings-messages.txt [A-desktop]) | 0 screens / 0 | 4 screens / 4 (e.g. 029-s5-texts-top.txt [B-desktop]) | 10 screens / 27 (e.g. 19-not-done-moved.txt [C-ryan-320]) |
| visit / visits | 124 screens / 437 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 200 screens / 541 (e.g. 005-s2-empty-home-new-customer-april.txt [B-desktop]) | 83 screens / 176 (e.g. 01-home.txt [C-ryan-320]) |
| Bill / Billing / bill | 98 screens / 251 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 6 screens / 10 (e.g. 25-search-customer.txt [C-ryan-320]) |
| Invoice | 149 screens / 566 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 31 screens / 49 (e.g. 007-s2-empty-home-invoice-waiting.txt [B-desktop]) | 14 screens / 20 (e.g. 11-mark-complete.txt [C-ryan-320]) |
| truck | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| trip | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| request | 149 screens / 219 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 8 screens / 8 (e.g. 013-s3-book-service-step.txt [B-desktop]) | 5 screens / 6 (e.g. 23-search-tab.txt [C-ryan-320]) |
| job | 149 screens / 695 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 80 screens / 104 (e.g. 03-activity-row.txt [C-ryan-320]) |
| Scheduled | 73 screens / 180 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 27 screens / 111 (e.g. 01-home.txt [C-ryan-320]) |
| Unscheduled | 65 screens / 102 (e.g. 002-office-ryan-1440-nav-schedule.txt [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 2 screens / 6 (e.g. 27-search-chip-jobs.txt [C-ryan-320]) |
| Active | 85 screens / 193 (e.g. 003-office-ryan-1440-nav-customers.txt [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 16 screens / 16 (e.g. 09-on-my-way.txt [C-ryan-320]) |
| Skipped | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Paid | 86 screens / 390 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 37 screens / 49 (e.g. 006-s2-empty-home-returning-october.txt [B-desktop]) | 43 screens / 71 (e.g. 01-home.txt [C-ryan-320]) |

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
| Complete | Complete system activation and check. | 141-s16-zero-nothing-booked-new-customer-apr [B-desktop] |
| request | Request one | 156-s16-zero-repair-turned-off.txt [B-desktop] |
| Complete | Complete system activation and check. | 005-s2-empty-home-new-customer-april.txt [B-phone] |
| Complete | Complete system activation and check. | 007-s2-empty-home-invoice-waiting.txt [B-phone] |
| request | Request one | 013-s3-book-service-step.txt [B-phone] |
| request | Request one | 014-s3-book-service-chosen.txt [B-phone] |
| request | Request one | 021-s4-book-again-service.txt [B-phone] |
| stop | Trailhead: your fall blowout is Tue, Oct 5 at 2:00 pm. Ryan will be there. Doesn't work? Pick another day: trailheadirri | 029-s5-texts-top.txt [B-phone] |
| stop | Trailhead: your fall blowout is Tue, Oct 5 at 2:00 pm. Ryan will be there. Doesn't work? Pick another day: trailheadirri | 030-s5-texts-bottom.txt [B-phone] |
| Complete | Complete system activation and check. | 038-s6-home-pass-canceled.txt [B-phone] |
| Complete | Complete system activation and check. | 141-s16-zero-nothing-booked-new-customer-apr [B-phone] |
| request | Request one | 156-s16-zero-repair-turned-off.txt [B-phone] |

## 4. Money

Catalogue read from `src/lib/services.ts`, `src/lib/season-pass.ts`, `src/lib/rachio-data.ts`: repair $145; turn-on $145 up to 8 zones, +$10 a zone; inspection $145 up to 8, +$10; blowout $95 up to 6, +$10; Rachio 8 zones $350, 16 zones $420; water efficiency $145; install, larger repair, lights quoted. Pass = turn-on + blowout (+ inspection add-on).

Dollar amounts found: 1759. Flagged against the catalogue: 10.

### 4a. Flagged amounts

| prototype | amount | service word | line | zones on screen | flag | file |
|---|---|---|---|---|---|---|
| A desktop | $240 | turn-on | Paid in full. $240 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 033-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | $240 | turn-on | Paid in full. $240 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | $240 | turn-on | Paid in full. $240 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 079-office-ryan-1440-sweep-jobs-6-season-pas [A-desktop] |
| A desktop | $95, | repair | Trailhead: invoice for your repair, $95, due Nov 11. |  | NOT derivable: repair is 145 | 080-office-ryan-1440-sweep-jobs-7-fall-blowo [A-desktop] |
| A desktop | $115, | repair | Trailhead: invoice for your repair, $115, due Nov 24. |  | NOT derivable: repair is 145 | 083-office-ryan-1440-sweep-jobs-10-fall-blow [A-desktop] |
| A desktop | $115 | repair | Receipt: $115 for your repair at 18 Cedar Way |  | NOT derivable: repair is 145 | 085-office-ryan-1440-sweep-jobs-12-fall-blow [A-desktop] |
| A desktop | $95 | repair | Receipt: $95 for your repair at 70 Ridge Rd |  | NOT derivable: repair is 145 | 091-office-ryan-1440-sweep-jobs-18-fall-blow [A-desktop] |
| A desktop | $95 | repair | Receipt: $95 for your repair at 8 Willow Dr |  | NOT derivable: repair is 145 | 093-office-ryan-1440-sweep-jobs-20-fall-blow [A-desktop] |
| A desktop | $95 | repair | Receipt: $95 for your repair at 154 Aspen Ct |  | NOT derivable: repair is 145 | 094-office-ryan-1440-sweep-jobs-21-fall-blow [A-desktop] |
| A desktop | $95 | repair | Receipt: $95 for your repair at 100 Briggs St |  | NOT derivable: repair is 145 | 104-office-ryan-1440-sweep-jobs-31-fall-blow [A-desktop] |

### 4b. Every distinct service and amount on a line together

| service word | amount | lines | prototypes | flag | example |
|---|---|---|---|---|---|
| blowout | $105 | 22 | C Ryan 320, C Ryan 375, C Aaron/tech 320, C Aaron/tech 375 |  | 01-home.txt [C-ryan-320] |
| blowout | $115, | 6 | A desktop |  | 064-office-ryan-1440-sweep-customers-27-greg [A-desktop] |
| blowout | $115 | 14 | A desktop, C Aaron/tech 320, C Aaron/tech 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| blowout | $145 | 1 | A desktop |  | 018-office-ryan-1440-settings-messages.txt [A-desktop] |
| blowout | $95, | 1 | A desktop |  | 118-office-ryan-1440-sweep-invoices-4-inv-20 [A-desktop] |
| blowout | $95 | 74 | A desktop, C Ryan 320, C Ryan 375, C Aaron/tech 320, C Aaron/tech 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| inspection | $145 | 24 | B desktop, B phone |  | 081-s11-pass-april-first-screen.txt [B-desktop] |
| lights | $1,200, | 2 | B desktop, B phone |  | 133-s14-the-quote-text.txt [B-desktop] |
| lights | $1,200 | 6 | A desktop |  | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| lights | $200 | 2 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| lights | $300 | 5 | A desktop, B desktop, B phone |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| lights | $750 | 3 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| pass | $0 | 1 | A desktop |  | 008-office-ryan-1440-nav-reports.txt [A-desktop] |
| pass | $240 | 1 | A desktop |  | 008-office-ryan-1440-nav-reports.txt [A-desktop] |
| repair | $0 | 3 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $1,150 | 3 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $115, | 1 | A desktop | NOT derivable: repair is 145 | 083-office-ryan-1440-sweep-jobs-10-fall-blow [A-desktop] |
| repair | $115 | 1 | A desktop | NOT derivable: repair is 145 | 085-office-ryan-1440-sweep-jobs-12-fall-blow [A-desktop] |
| repair | $145, | 36 | A desktop, B desktop, B phone |  | 062-office-ryan-1440-sweep-customers-25-joe- [A-desktop] |
| repair | $145 | 68 | A desktop, B desktop, B phone, C Ryan 320, C Ryan 375, C Aaron/tech 320, C Aaron/tech 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| repair | $620 | 6 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $860 | 4 | A desktop |  | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| repair | $95, | 1 | A desktop | NOT derivable: repair is 145 | 080-office-ryan-1440-sweep-jobs-7-fall-blowo [A-desktop] |
| repair | $95 | 4 | A desktop | NOT derivable: repair is 145 | 091-office-ryan-1440-sweep-jobs-18-fall-blow [A-desktop] |
| turn-on | $145, | 4 | A desktop |  | 035-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| turn-on | $145 | 16 | A desktop, C Ryan 320, C Ryan 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| turn-on | $240 | 3 | A desktop | NOT derivable: turn-on is 145 +10/zone over 8 | 033-office-ryan-1440-record-job-season-pass- [A-desktop] |

### 4c. Totals against the rows on the same screen (heuristic: the dollar amounts on the lines directly above a 'Total' line, back to the previous heading/blank, summed)

| prototype | total line | total | rows above | sum | result | file |
|---|---|---|---|---|---|---|
| A desktop | Total $210 | 210 | (none above) |  | no rows found | 023-office-ryan-1440-record-customer-season- [A-desktop] |
| A desktop | Total $210 | 210 | (none above) |  | no rows found | 024-office-ryan-1440-record-customer-season- [A-desktop] |
| A desktop | Total $210 | 210 | (none above) |  | no rows found | 025-office-ryan-1440-record-customer-season- [A-desktop] |
| A desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 028-office-ryan-1440-record-quote-q-2026-000 [A-desktop] |
| A desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 029-office-ryan-1440-record-quote-q-2026-000 [A-desktop] |
| A desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 030-office-ryan-1440-record-quote-q-2026-000 [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 031-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 032-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | Season total $240 | 240 | 145 + 95 | 240 | match | 033-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | Total $240 | 240 | (none above) |  | no rows found | 033-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | Season total $240 | 240 | 145 + 95 | 240 | match | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | Total $240 | 240 | (none above) |  | no rows found | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 035-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 036-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 037-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| A desktop | Total $210 | 210 | (none above) |  | no rows found | 040-office-ryan-1440-sweep-customers-3-dale- [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 074-office-ryan-1440-sweep-jobs-1-sprinkler- [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 075-office-ryan-1440-sweep-jobs-2-sprinkler- [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 075-office-ryan-1440-sweep-jobs-2-sprinkler- [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 076-office-ryan-1440-sweep-jobs-3-sprinkler- [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 077-office-ryan-1440-sweep-jobs-4-sprinkler- [A-desktop] |
| A desktop | Season total $240 | 240 | 145 + 95 | 240 | match | 078-office-ryan-1440-sweep-jobs-5-season-pas [A-desktop] |
| A desktop | Season total $240 | 240 | 145 + 95 | 240 | match | 079-office-ryan-1440-sweep-jobs-6-season-pas [A-desktop] |
| A desktop | Total $240 | 240 | (none above) |  | no rows found | 079-office-ryan-1440-sweep-jobs-6-season-pas [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 080-office-ryan-1440-sweep-jobs-7-fall-blowo [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 081-office-ryan-1440-sweep-jobs-8-sprinkler- [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 082-office-ryan-1440-sweep-jobs-9-sprinkler- [A-desktop] |
| A desktop | Total $115 | 115 | 115 + 115 | 230 | DIFFERS | 083-office-ryan-1440-sweep-jobs-10-fall-blow [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 084-office-ryan-1440-sweep-jobs-11-sprinkler [A-desktop] |
| A desktop | Total $115 | 115 | 115 + 115 | 230 | DIFFERS | 085-office-ryan-1440-sweep-jobs-12-fall-blow [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 086-office-ryan-1440-sweep-jobs-13-sprinkler [A-desktop] |
| A desktop | Total $600 | 600 | 600 + 600 | 1200 | DIFFERS | 088-office-ryan-1440-sweep-jobs-15-christmas [A-desktop] |
| A desktop | Total $600 | 600 | (none above) |  | no rows found | 088-office-ryan-1440-sweep-jobs-15-christmas [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 089-office-ryan-1440-sweep-jobs-16-spring-tu [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 090-office-ryan-1440-sweep-jobs-17-sprinkler [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 091-office-ryan-1440-sweep-jobs-18-fall-blow [A-desktop] |
| A desktop | Total $750 | 750 | 750 | 750 | match | 092-office-ryan-1440-sweep-jobs-19-christmas [A-desktop] |
| A desktop | Total $750 | 750 | (none above) |  | no rows found | 092-office-ryan-1440-sweep-jobs-19-christmas [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 093-office-ryan-1440-sweep-jobs-20-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 094-office-ryan-1440-sweep-jobs-21-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 095-office-ryan-1440-sweep-jobs-22-fall-blow [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 096-office-ryan-1440-sweep-jobs-23-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 096-office-ryan-1440-sweep-jobs-23-sprinkler [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 097-office-ryan-1440-sweep-jobs-24-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | (none above) |  | no rows found | 097-office-ryan-1440-sweep-jobs-24-fall-blow [A-desktop] |
| A desktop | Total $105 | 105 | 105 + 105 | 210 | DIFFERS | 098-office-ryan-1440-sweep-jobs-25-fall-blow [A-desktop] |
| A desktop | Total $105 | 105 | (none above) |  | no rows found | 098-office-ryan-1440-sweep-jobs-25-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 099-office-ryan-1440-sweep-jobs-26-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | (none above) |  | no rows found | 099-office-ryan-1440-sweep-jobs-26-fall-blow [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 100-office-ryan-1440-sweep-jobs-27-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 100-office-ryan-1440-sweep-jobs-27-sprinkler [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 101-office-ryan-1440-sweep-jobs-28-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | (none above) |  | no rows found | 101-office-ryan-1440-sweep-jobs-28-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 102-office-ryan-1440-sweep-jobs-29-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | (none above) |  | no rows found | 102-office-ryan-1440-sweep-jobs-29-fall-blow [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 103-office-ryan-1440-sweep-jobs-30-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 103-office-ryan-1440-sweep-jobs-30-sprinkler [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 104-office-ryan-1440-sweep-jobs-31-fall-blow [A-desktop] |
| A desktop | Total $115 | 115 | 115 + 115 | 230 | DIFFERS | 105-office-ryan-1440-sweep-jobs-32-fall-blow [A-desktop] |
| A desktop | Total $115 | 115 | (none above) |  | no rows found | 105-office-ryan-1440-sweep-jobs-32-fall-blow [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 106-office-ryan-1440-sweep-jobs-33-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 106-office-ryan-1440-sweep-jobs-33-sprinkler [A-desktop] |
| A desktop | Total $105 | 105 | 105 + 105 | 210 | DIFFERS | 107-office-ryan-1440-sweep-jobs-34-fall-blow [A-desktop] |
| A desktop | Total $105 | 105 | (none above) |  | no rows found | 107-office-ryan-1440-sweep-jobs-34-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 108-office-ryan-1440-sweep-jobs-35-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | (none above) |  | no rows found | 108-office-ryan-1440-sweep-jobs-35-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 109-office-ryan-1440-sweep-jobs-36-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | (none above) |  | no rows found | 109-office-ryan-1440-sweep-jobs-36-fall-blow [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 110-office-ryan-1440-sweep-jobs-37-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 110-office-ryan-1440-sweep-jobs-37-sprinkler [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 111-office-ryan-1440-sweep-jobs-38-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | (none above) |  | no rows found | 111-office-ryan-1440-sweep-jobs-38-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | 95 + 95 | 190 | DIFFERS | 112-office-ryan-1440-sweep-jobs-39-fall-blow [A-desktop] |
| A desktop | Total $95 | 95 | (none above) |  | no rows found | 112-office-ryan-1440-sweep-jobs-39-fall-blow [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 113-office-ryan-1440-sweep-jobs-40-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 113-office-ryan-1440-sweep-jobs-40-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 114-office-ryan-1440-sweep-jobs-41-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 114-office-ryan-1440-sweep-jobs-41-sprinkler [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 115-office-ryan-1440-sweep-invoices-1-inv-20 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 116-office-ryan-1440-sweep-invoices-2-inv-20 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 117-office-ryan-1440-sweep-invoices-3-inv-20 [A-desktop] |
| A desktop | Total $95 | 95 | 0 |  | DIFFERS | 118-office-ryan-1440-sweep-invoices-4-inv-20 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 119-office-ryan-1440-sweep-invoices-5-inv-20 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 120-office-ryan-1440-sweep-invoices-6-inv-20 [A-desktop] |
| A desktop | Total $115 | 115 | 0 |  | DIFFERS | 121-office-ryan-1440-sweep-invoices-7-inv-20 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 122-office-ryan-1440-sweep-invoices-8-inv-20 [A-desktop] |
| A desktop | Total $115 | 115 | 0 |  | DIFFERS | 123-office-ryan-1440-sweep-invoices-9-inv-20 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 124-office-ryan-1440-sweep-invoices-10-inv-2 [A-desktop] |
| A desktop | Total $145 | 145 | 0 |  | DIFFERS | 125-office-ryan-1440-sweep-invoices-11-inv-2 [A-desktop] |
| A desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 126-office-ryan-1440-sweep-quotes-1-q-2026-0 [A-desktop] |
| A desktop | Total $860 | 860 | 145 + 230 + 485 | 860 | match | 127-office-ryan-1440-sweep-quotes-2-q-2026-0 [A-desktop] |
| A desktop | Total $0 | 0 | (none above) |  | no rows found | 128-office-ryan-1440-sweep-quotes-3-q-2026-0 [A-desktop] |
| A desktop | Total $620 | 620 | (none above) |  | no rows found | 129-office-ryan-1440-sweep-quotes-4-q-2026-0 [A-desktop] |
| A desktop | Total $1,150 | 1150 | 650 + 500 | 1150 | match | 130-office-ryan-1440-sweep-quotes-5-q-2026-0 [A-desktop] |
| A desktop | Total $750 | 750 | 550 + 200 | 750 | match | 131-office-ryan-1440-sweep-quotes-6-q-2026-0 [A-desktop] |
| A desktop | Total $620 | 620 | 620 | 620 | match | 132-office-ryan-1440-sweep-quotes-7-q-2026-0 [A-desktop] |
| A desktop | Total $145 | 145 | 145 + 145 | 290 | DIFFERS | 141-office-ryan-1440-visit-mark-complete.txt [A-desktop] |
| A desktop | Total $145 | 145 | (none above) |  | no rows found | 141-office-ryan-1440-visit-mark-complete.txt [A-desktop] |
| B desktop | Total $145 | 145 | 145 | 145 | match | 066-s9-pay-page.txt [B-desktop] |
| B desktop | Total $145 | 145 | 145 | 145 | match | 071-s9-pay-card-on-file.txt [B-desktop] |
| B desktop | Total $145 | 145 | 145 | 145 | match | 072-s9-pay-already-paid.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 081-s11-pass-april-first-screen.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 082-s11-pass-april-details.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 092-s11-pass-january-first-screen.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 093-s11-pass-january-details.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 097-s11-pass-july-first-screen.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 098-s11-pass-july-details.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 102-s11-pass-october-first-screen.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 103-s11-pass-october-details.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 113-s11-pass-december-first-screen.txt [B-desktop] |
| B desktop | Season total $260 | 260 | 145 + 115 | 260 | match | 114-s11-pass-december-details.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 118-s11-pass-website-august-first-screen.txt [B-desktop] |
| B desktop | Season total $115 | 115 | 115 | 115 | match | 119-s11-pass-website-august-details.txt [B-desktop] |
| B desktop | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 134-s14-the-quote.txt [B-desktop] |
| B phone | Total $145 | 145 | 145 | 145 | match | 066-s9-pay-page.txt [B-phone] |
| B phone | Total $145 | 145 | 145 | 145 | match | 071-s9-pay-card-on-file.txt [B-phone] |
| B phone | Total $145 | 145 | 145 | 145 | match | 072-s9-pay-already-paid.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 081-s11-pass-april-first-screen.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 082-s11-pass-april-details.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 092-s11-pass-january-first-screen.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 093-s11-pass-january-details.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 097-s11-pass-july-first-screen.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 098-s11-pass-july-details.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 102-s11-pass-october-first-screen.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 103-s11-pass-october-details.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 113-s11-pass-december-first-screen.txt [B-phone] |
| B phone | Season total $260 | 260 | 145 + 115 | 260 | match | 114-s11-pass-december-details.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 118-s11-pass-website-august-first-screen.txt [B-phone] |
| B phone | Season total $115 | 115 | 115 | 115 | match | 119-s11-pass-website-august-details.txt [B-phone] |
| B phone | Total $1,200 | 1200 | 900 + 300 | 1200 | match | 134-s14-the-quote.txt [B-phone] |
| C Ryan 375 | Total $0 | 0 | (none above) |  | no rows found | 30-quote-page.txt [C-ryan-375] |

### 4d. Home money strips (Today / Done / Ahead / Unpaid) as shown

| prototype | strip text | file |
|---|---|---|
| A desktop | Today’s money Today $1,090 Complete $285 Ahead $805 Unpaid $95 | 001-office-ryan-1440-nav-home.txt [A-desktop] |

## 5. Dates

Weekday+date strings found: 570. Matching neither 2026 nor 2027: 2.

### 5a. Weekday/date mismatches

| prototype | date | years where that weekday matches | flag | line | file |
|---|---|---|---|---|---|
| A desktop | Fri, May 10 | none | WEEKDAY MISMATCH for 2026 and 2027 | Fri, May 10, 2024 | 090-office-ryan-1440-sweep-jobs-17-sprinkler [A-desktop] |
| A desktop | Thu, Oct 12 | 2028 | WEEKDAY MISMATCH for 2026 and 2027 | Thu, Oct 12, 2023 | 091-office-ryan-1440-sweep-jobs-18-fall-blow [A-desktop] |

### 5b. Every distinct weekday+date string, per prototype, with the year(s) it is valid in

| prototype | date | valid years | count |
|---|---|---|---|
| A desktop | Fri, May 10 | none | 1 |
| A desktop | Fri, Nov 13 | 2026 | 30 |
| A desktop | Friday, November 13 | 2026 | 1 |
| A desktop | Mon, May 3 | 2027 | 17 |
| A desktop | Mon, Nov 16 | 2026 | 31 |
| A desktop | Mon, Nov 9 | 2026 | 4 |
| A desktop | Mon, Oct 12 | 2026 | 3 |
| A desktop | Mon, Oct 26 | 2026 | 1 |
| A desktop | Thu Nov 12 | 2026 | 10 |
| A desktop | Thu, Apr 16 | 2026 | 1 |
| A desktop | Thu, Nov 12 | 2026 | 22 |
| A desktop | Thu, Oct 12 | 2028 | 1 |
| A desktop | Thu, Oct 22 | 2026 | 2 |
| A desktop | Thursday, Nov 12 | 2026 | 1 |
| A desktop | Thursday, November 12 | 2026 | 3 |
| A desktop | Tue, Apr 28 | 2026 | 9 |
| A desktop | Tue, Nov 10 | 2026 | 5 |
| A desktop | Tue, Nov 24 | 2026 | 1 |
| A desktop | Tue, Nov 3 | 2026 | 4 |
| A desktop | Tue, Oct 12 | 2027 | 1 |
| A desktop | Tue, Oct 27 | 2026 | 1 |
| A desktop | Wed, Nov 11 | 2026 | 10 |
| A desktop | Wed, Nov 18 | 2026 | 54 |
| A desktop | Wed, Nov 4 | 2026 | 2 |
| A desktop | Wed, Oct 14 | 2026 | 1 |
| B desktop | Fri, Apr 2 | 2027 | 1 |
| B desktop | Friday, October 1 | 2027 | 1 |
| B desktop | Mon, Oct 4 | 2027 | 2 |
| B desktop | Monday, April 19 | 2027 | 1 |
| B desktop | Monday, April 26 | 2027 | 8 |
| B desktop | Monday, October 4 | 2027 | 1 |
| B desktop | Sunday, April 18 | 2027 | 3 |
| B desktop | Thu, Apr 29 | 2027 | 2 |
| B desktop | Thu, Apr 8 | 2027 | 7 |
| B desktop | Thu, Mar 18 | 2027 | 1 |
| B desktop | Thursday, April 15 | 2027 | 11 |
| B desktop | Thursday, April 29 | 2027 | 5 |
| B desktop | Thursday, April 8 | 2027 | 1 |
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
| B desktop | Wednesday, October 13 | 2027 | 9 |
| B phone | Fri, Apr 2 | 2027 | 1 |
| B phone | Friday, October 1 | 2027 | 1 |
| B phone | Mon, Oct 4 | 2027 | 2 |
| B phone | Monday, April 19 | 2027 | 1 |
| B phone | Monday, April 26 | 2027 | 8 |
| B phone | Monday, October 4 | 2027 | 1 |
| B phone | Sunday, April 18 | 2027 | 3 |
| B phone | Thu, Apr 29 | 2027 | 1 |
| B phone | Thu, Apr 8 | 2027 | 2 |
| B phone | Thursday, April 15 | 2027 | 11 |
| B phone | Thursday, April 29 | 2027 | 5 |
| B phone | Thursday, April 8 | 2027 | 1 |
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
| B phone | Wednesday, October 13 | 2027 | 9 |
| C Aaron/tech 320 | Fri, Nov 13 | 2026 | 8 |
| C Aaron/tech 320 | Friday, November 13 | 2026 | 1 |
| C Aaron/tech 320 | Mon, Nov 16 | 2026 | 2 |
| C Aaron/tech 320 | Monday, November 9 | 2026 | 1 |
| C Aaron/tech 320 | Thursday, November 12 | 2026 | 9 |
| C Aaron/tech 320 | Tuesday, April 28 | 2026 | 2 |
| C Aaron/tech 320 | Tuesday, June 9 | 2026 | 4 |
| C Aaron/tech 320 | Tuesday, November 10 | 2026 | 1 |
| C Aaron/tech 320 | Wed, Nov 11 | 2026 | 1 |
| C Aaron/tech 320 | Wed, Nov 18 | 2026 | 1 |
| C Aaron/tech 375 | Fri, Nov 13 | 2026 | 8 |
| C Aaron/tech 375 | Friday, November 13 | 2026 | 1 |
| C Aaron/tech 375 | Mon, Nov 16 | 2026 | 2 |
| C Aaron/tech 375 | Monday, November 9 | 2026 | 1 |
| C Aaron/tech 375 | Thursday, November 12 | 2026 | 13 |
| C Aaron/tech 375 | Tuesday, April 28 | 2026 | 2 |
| C Aaron/tech 375 | Tuesday, June 9 | 2026 | 3 |
| C Aaron/tech 375 | Tuesday, November 10 | 2026 | 1 |
| C Aaron/tech 375 | Wed, Nov 11 | 2026 | 1 |
| C Aaron/tech 375 | Wed, Nov 18 | 2026 | 1 |
| C Ryan 320 | Fri, Nov 13 | 2026 | 10 |
| C Ryan 320 | Friday, November 13 | 2026 | 2 |
| C Ryan 320 | Mon, May 3 | 2027 | 1 |
| C Ryan 320 | Mon, Nov 16 | 2026 | 4 |
| C Ryan 320 | Monday, November 9 | 2026 | 1 |
| C Ryan 320 | Thursday, November 12 | 2026 | 10 |
| C Ryan 320 | Tue, Nov 3 | 2026 | 1 |
| C Ryan 320 | Tuesday, April 28 | 2026 | 3 |
| C Ryan 320 | Tuesday, November 10 | 2026 | 1 |
| C Ryan 320 | Wed, Nov 11 | 2026 | 1 |
| C Ryan 320 | Wed, Nov 18 | 2026 | 2 |
| C Ryan 375 | Fri, Nov 13 | 2026 | 10 |
| C Ryan 375 | Friday, November 13 | 2026 | 2 |
| C Ryan 375 | Mon, May 3 | 2027 | 1 |
| C Ryan 375 | Mon, Nov 16 | 2026 | 4 |
| C Ryan 375 | Monday, November 9 | 2026 | 1 |
| C Ryan 375 | Thursday, November 12 | 2026 | 9 |
| C Ryan 375 | Tue, Nov 3 | 2026 | 1 |
| C Ryan 375 | Tuesday, April 28 | 2026 | 3 |
| C Ryan 375 | Tuesday, November 10 | 2026 | 1 |
| C Ryan 375 | Wed, Nov 11 | 2026 | 1 |
| C Ryan 375 | Wed, Nov 18 | 2026 | 2 |

### 5c. Stated 'today' and similar anchors

| prototype | line | file |
|---|---|---|
| A desktop | Today | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | Today’s money | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | Today’s jobs | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | 7 ahead today | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | 3 complete today | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| A desktop | , today | 002-office-ryan-1440-nav-schedule.txt [A-desktop] |
| A desktop | Active	792 Cherry Ave, Firestone	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	419 Cottonwood Cir, Erie	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	422 Coal Creek Dr, Broomfield	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	206 Coal Creek Dr, Erie	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	153 Weld County Rd 5, Broomfield	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	312 Cherry Ave, Lafayette	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Active	365 Pine St, Erie	Today	— | 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| A desktop | Today	0 of 1 complete | 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| A desktop | Reminded today | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| A desktop | Added today · 77 Aspen Way, Firestone | 041-office-ryan-1440-sweep-customers-4-priya [A-desktop] |
| A desktop | 3. Today | 075-office-ryan-1440-sweep-jobs-2-sprinkler- [A-desktop] |
| A desktop | Today, Thu Nov 12 | 094-office-ryan-1440-sweep-jobs-21-fall-blow [A-desktop] |
| B desktop | Today, 8:12 am | 029-s5-texts-top.txt [B-desktop] |
| B desktop | Today, 11:30 am | 029-s5-texts-top.txt [B-desktop] |
| B desktop | Today, 11:31 am | 029-s5-texts-top.txt [B-desktop] |
| B desktop | Today | 029-s5-texts-top.txt [B-desktop] |
| B phone | Today, 8:12 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today, 11:30 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today, 11:31 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today | 029-s5-texts-top.txt [B-phone] |
| C Ryan 320 | Today | 02-activity.txt [C-ryan-320] |
| C Ryan 320 | Today's visits | 19-not-done-moved.txt [C-ryan-320] |
| C Ryan 320 | 1 ahead today | 19-not-done-moved.txt [C-ryan-320] |
| C Ryan 320 | 3 complete today | 19-not-done-moved.txt [C-ryan-320] |
| C Ryan 320 | 6 ahead today | 35-people-control.txt [C-ryan-320] |
| C Ryan 375 | Today | 02-activity.txt [C-ryan-375] |
| C Ryan 375 | Today's visits | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 1 ahead today | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 3 complete today | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 4 ahead today | 35-people-control.txt [C-ryan-375] |
| C Ryan 375 | 4 complete today | 35-people-control.txt [C-ryan-375] |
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
| A desktop | blowout | May 21 | The words customers read for the day of a visit, and the invoice reminder text. Placeholders: {first | 018-office-ryan-1440-settings-messages.txt [A-desktop] |

Past dates shown as upcoming cannot be decided from text alone: compare 5c's 'today' with 5b by hand, per prototype.

## 6. Navigation labels

| where | labels in order |
|---|---|
| A desktop sidebar order | Home > Schedule > Customers > Requests > 2 new > Quotes > 2 waiting > Jobs > Invoices > 4 past due > Reports > Settings > RG > Ryan |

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

Record pages: the first lines of the page (back/crumb labels and title) after opening from a list:

| prototype | opened | first lines | file |
|---|---|---|---|
| A desktop | record customer (Andrea Dalton) | Search \| ⌘K \| Prototype \| · \| Customers \| › \| Andrea Dalton \| Start over | 020-office-ryan-1440-record-customer-andrea- [A-desktop] |
| A desktop | record customer, season pass holder (Dale Whitaker) | Search \| ⌘K \| Prototype \| · \| Customers \| › \| Dale Whitaker \| Start over | 023-office-ryan-1440-record-customer-season- [A-desktop] |
| A desktop | record request (Rosa Delgado) | Search \| ⌘K \| Prototype \| · \| Requests \| › \| Request from Rosa Delgado \| Start over | 026-office-ryan-1440-record-request-rosa-del [A-desktop] |
| A desktop | record quote (Q-2026-0007) | Search \| ⌘K \| Prototype \| · \| Quotes \| › \| Q-2026-0007 \| Start over | 028-office-ryan-1440-record-quote-q-2026-000 [A-desktop] |
| A desktop | record job, one-off (Sprinkler repair) | Search \| ⌘K \| Prototype \| · \| Jobs \| › \| Sprinkler repair \| Start over | 031-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| A desktop | record job, Season Pass (Season Pass TH-2026-0003) | Search \| ⌘K \| Prototype \| · \| Jobs \| › \| Season Pass 2026 \| Start over | 033-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | record invoice (INV-2026-0003) | Search \| ⌘K \| Prototype \| · \| Invoices \| › \| INV-2026-0003 \| Start over | 035-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |

## 8. Measurements per prototype (from Part 1)

| group | screens | overflowX (elements) | screens with overflowX | clipped | small targets (<44) | unnamed | console/network errors | empty headings | duplicate consecutive headings |
|---|---|---|---|---|---|---|---|---|---|
| A desktop | 149 | 60 | 17 | 121 | 0 | 0 | 8 | 0 | 0 |
| A phone | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| B phone | 168 | 204 | 41 | 0 | 0 | 0 | 0 | 0 | 0 |
| B desktop | 168 | 44 | 11 | 0 | 0 | 0 | 0 | 0 | 0 |
| C ryan 375 | 35 | 45 | 13 | 0 | 0 | 0 | 0 | 0 | 0 |
| C tech 375 | 34 | 65 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| C ryan 320 | 35 | 55 | 16 | 0 | 0 | 0 | 0 | 0 | 0 |
| C tech 320 | 34 | 46 | 13 | 0 | 0 | 0 | 0 | 0 | 0 |
| C ryan 1440 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| C tech 1440 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

### 8. Worst 20 screens by overflow

| group | step | count | first examples | file |
|---|---|---|---|---|
| A desktop | Schedule, Map panel | 9 | spill div[data-slot=hour-gutter] "8 am 9 am 10 am 11 am 12 pm 1 pm 2 pm 3 pm 4 pm" ; spill div.flex.flex-col "Mon 9 Tue 10 Wed 11 Thu 12 Fri 13 10 am 3 11:45 am 4 2:30 pm" ; spill div.group.relative "Visit 1, 8:30 am, Ch | 014-office-ryan-1440-schedule-map-panel.jpg |
| C tech 320 | home | 8 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 5 3:45 pm 5 visits 1 of 5 compl" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 5 3:45 pm 5 visits 1 of 5 compl" | 01-home.jpg |
| A desktop | nav Home | 7 | spill div.group.relative "10 am" ; spill div.group.relative "3 11:45 am" ; spill div.group.relative "8 am" | 001-office-ryan-1440-nav-home.jpg |
| C ryan 320 | schedule-tab | 7 | spill button[data-slot=button] "4" ; spill div[data-slot=field-shell] "8:30 am 10 am 3 11:45 am 4 5 4 pm 10 visits · $1,090 3 of 10" ; spill div.w-full.px-0 "8:30 am 10 am 3 11:45 am 4 5 4 pm 10 visits · $1,090 3 of 10" | 32-schedule-tab.jpg |
| C ryan 375 | home | 7 | spill button[data-slot=button] "4" ; spill div[data-slot=field-shell] "8:30 am 10 am 3 11:45 am 4 5 4 pm 10 visits · $1,090 3 of 10" ; spill div.w-full.px-0 "8:30 am 10 am 3 11:45 am 4 5 4 pm 10 visits · $1,090 3 of 10" | 01-home.jpg |
| C tech 320 | back-home | 7 | spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 5 3:45 pm 5 visits 1 of 5 compl" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 5 3:45 pm 5 visits 1 of 5 compl" ; spill div.group.relative "8 am" | 04-back-home.jpg |
| C tech 320 | more | 7 | spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 5 3:45 pm 5 visits 1 of 5 compl" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 5 3:45 pm 5 visits 1 of 5 compl" ; spill div.group.relative "8 am" | 05-more.jpg |
| C tech 320 | home-again | 7 | spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 5 3:45 pm 5 visits 1 of 5 compl" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 5 3:45 pm 5 visits 1 of 5 compl" ; spill div.group.relative "8 am" | 08-home-again.jpg |
| C tech 375 | home | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 01-home.jpg |
| C tech 375 | needs-line | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 06-needs-line.jpg |
| C tech 375 | needs-action-row | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 07-needs-action-row.jpg |
| C tech 375 | home-again | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 08-home-again.jpg |
| C tech 375 | directions | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 33-directions.jpg |
| C tech 375 | people-control | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 34-people-control.jpg |
| A desktop | nav Settings | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 009-office-ryan-1440-nav-settings.jpg |
| A desktop | Settings, Services | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 016-office-ryan-1440-settings-services.jpg |
| A desktop | Settings, Billing | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 017-office-ryan-1440-settings-billing.jpg |
| A desktop | Settings, Messages | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 018-office-ryan-1440-settings-messages.jpg |
| A desktop | Settings, API keys | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 019-office-ryan-1440-settings-api-keys.jpg |
| B phone | 2 empty Home pass every visit done | 6 | past-viewport div[data-slot=pass-card-sheen] "" ; past-viewport div.absolute.inset-0 "" ; past-viewport div.absolute.inset-0 "" | 009-s2-empty-home-pass-every-visit-done.jpg |

### 8. Worst 20 screens by ellipsis-clipped text

| group | step | count | first examples | file |
|---|---|---|---|---|
| A desktop | record invoice (INV-2026-0003) | 4 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block | 035-office-ryan-1440-record-invoice-inv-2026-0003-.jpg |
| A desktop | record invoice (INV-2026-0003) > primary "Send a p | 4 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block | 036-office-ryan-1440-record-invoice-inv-2026-0003-primary-send-a-paymen.jpg |
| A desktop | record invoice (INV-2026-0003) > More menu | 4 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block | 037-office-ryan-1440-record-invoice-inv-2026-0003-more-menu.jpg |
| A desktop | sweep Invoices #1 INV-2026-0003 | 4 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block | 115-office-ryan-1440-sweep-invoices-1-inv-2026-0003.jpg |
| A desktop | sweep Invoices #2 INV-2026-0035 | 3 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the sprinkler repair was due No" ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the sprinkler repair was due No" ; span.block | 116-office-ryan-1440-sweep-invoices-2-inv-2026-0035.jpg |
| A desktop | sweep Invoices #3 INV-2026-0036 | 3 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the sprinkler repair was due No" ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the sprinkler repair was due No" ; span.block | 117-office-ryan-1440-sweep-invoices-3-inv-2026-0036.jpg |
| A desktop | sweep Invoices #4 INV-2026-0038 | 3 | span.block.truncate "Trailhead: a reminder that your $95 invoice for the fall blowout was due Nov 11." ; span.block.truncate "Trailhead: a reminder that your $95 invoice for the fall blowout was due Nov 11." ; span.block | 118-office-ryan-1440-sweep-invoices-4-inv-2026-0038.jpg |
| A desktop | record job, one-off (Sprinkler repair) | 2 | span.block.truncate "Receipt: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: your repair is Wed, Nov 18." | 031-office-ryan-1440-record-job-one-off-sprinkler-repair-.jpg |
| A desktop | record job, one-off (Sprinkler repair) > More menu | 2 | span.block.truncate "Receipt: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: your repair is Wed, Nov 18." | 032-office-ryan-1440-record-job-one-off-sprinkler-repair-more-menu.jpg |
| A desktop | sweep Customers #28 Sam Ortiz | 2 | span.block.truncate "Trailhead: receipt for $145, your sprinkler repair at 14 Aspen Dr." ; span.block.truncate "Trailhead: invoice INV-2026-0029 for your sprinkler repair, $145, due Oct 28." | 065-office-ryan-1440-sweep-customers-28-sam-ortiz.jpg |
| A desktop | sweep Customers #29 Dana Cho | 2 | span.block.truncate "Trailhead: receipt for $115, your fall blowout at 18 Cedar Way." ; span.block.truncate "Trailhead: invoice INV-2026-0033 for your fall blowout, $115, due Nov 10." | 066-office-ryan-1440-sweep-customers-29-dana-cho.jpg |
| A desktop | sweep Customers #30 Priya Shah | 2 | span.block.truncate "Trailhead: receipt for $145, your sprinkler repair at 330 Elm Dr." ; span.block.truncate "Trailhead: invoice INV-2026-0040 for your sprinkler repair, $145, due Nov 18." | 067-office-ryan-1440-sweep-customers-30-priya-shah.jpg |
| A desktop | sweep Jobs #1 Sprinkler repair | 2 | span.block.truncate "Receipt: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: your repair is Wed, Nov 18." | 074-office-ryan-1440-sweep-jobs-1-sprinkler-repair.jpg |
| A desktop | sweep Jobs #3 Sprinkler repair | 2 | span.block.truncate "Trailhead: invoice for your repair, $145, due Nov 19." ; span.block.truncate "Trailhead: your repair is Wed, Nov 18." | 076-office-ryan-1440-sweep-jobs-3-sprinkler-repair.jpg |
| A desktop | sweep Jobs #4 Sprinkler repair | 2 | span.block.truncate "Trailhead: a reminder that invoice INV-2026-0035, $145, is due Nov 6." ; span.block.truncate "Trailhead: invoice for your repair, $145, due Nov 6." | 077-office-ryan-1440-sweep-jobs-4-sprinkler-repair.jpg |
| A desktop | sweep Jobs #7 Fall blowout | 2 | span.block.truncate "Trailhead: a reminder that invoice INV-2026-0038, $95, is due Nov 11." ; span.block.truncate "Trailhead: invoice for your repair, $95, due Nov 11." | 080-office-ryan-1440-sweep-jobs-7-fall-blowout.jpg |
| A desktop | sweep Jobs #8 Sprinkler repair | 2 | span.block.truncate "Trailhead: a reminder that invoice INV-2026-0036, $145, is due Nov 6." ; span.block.truncate "Trailhead: invoice for your repair, $145, due Nov 6." | 081-office-ryan-1440-sweep-jobs-8-sprinkler-repair.jpg |
| A desktop | sweep Jobs #9 Sprinkler repair | 2 | span.block.truncate "Trailhead: invoice for your repair, $145, due Nov 19." ; span.block.truncate "Trailhead: your repair is Wed, Nov 18." | 082-office-ryan-1440-sweep-jobs-9-sprinkler-repair.jpg |
| A desktop | sweep Jobs #10 Fall blowout | 2 | span.block.truncate "Trailhead: invoice for your repair, $115, due Nov 24." ; span.block.truncate "Trailhead: your repair is Tue, Nov 10." | 083-office-ryan-1440-sweep-jobs-10-fall-blowout.jpg |
| A desktop | sweep Jobs #11 Sprinkler repair | 2 | span.block.truncate "Receipt: $145 for your repair at 14 Aspen Dr" ; span.block.truncate "Trailhead: your repair is Wed, Nov 18." | 084-office-ryan-1440-sweep-jobs-11-sprinkler-repair.jpg |

### 8. Worst 20 screens by targets under 44x44 (phone widths)

| group | step | count | first examples | file |
|---|---|---|---|---|

### 8. Worst 20 screens by controls with no accessible name

| group | step | count | first examples | file |
|---|---|---|---|---|

(570 aborted module or index.json fetches caused by the harness reloading the story were dropped from the error counts; the Storybook dev server's own 404 for vite-inject-mocker-entry.js is also excluded.)

### 8. Screens with console or network errors

| group | step | errors | file |
|---|---|---|---|
| A desktop | sweep Customers #13 Andy Larson | requestfailed: http://localhost:6014/.storybook/storybook.css?t=1796395825541 | 050-office-ryan-1440-sweep-customers-13-andy-larson.jpg |
| A desktop | sweep Customers #28 Sam Ortiz | console: ReferenceError: INVOICES is not defined     at jobView (http://localhost:6014/src/app/(admin)/admin/_screens/design/walkthrough/jobs-data.ts?t=1796395904624:462:11)     at buildWalkWorld (htt | 065-office-ryan-1440-sweep-customers-28-sam-ortiz.jpg |
| A desktop | sweep Jobs #38 Fall blowout | requestfailed: http://localhost:6014/src/lib/admin/fixtures/snapshot.json?import | 111-office-ryan-1440-sweep-jobs-38-fall-blowout.jpg |
| A desktop | sweep Jobs #39 Fall blowout | requestfailed: http://localhost:6014/src/lib/admin/fixtures/snapshot.json?import | 112-office-ryan-1440-sweep-jobs-39-fall-blowout.jpg |
| A desktop | sweep Quotes #1 Q-2026-0007 | requestfailed: http://localhost:6014/@id/virtual:next/image | 126-office-ryan-1440-sweep-quotes-1-q-2026-0007.jpg |
| A desktop | sweep Quotes #7 Q-2026-0002 | requestfailed: http://localhost:6014/@id/virtual:next/image | 132-office-ryan-1440-sweep-quotes-7-q-2026-0002.jpg |

## 7. Controls that do nothing

### C-ryan-375: 4 controls pressed (cap 2000); 0 changed nothing within 1 s; 4 external/tel/mailto/map/story-shell controls excluded; 0 not clickable

| screen | control | tag | href |
|---|---|---|---|
