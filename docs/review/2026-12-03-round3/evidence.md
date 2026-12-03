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
| A-desktop | 46 |
| A-phone | 8 |
| B-phone | 168 |
| C-ryan-375 | 35 |
| C-tech-375 | 34 |

## 1. People

### 1a. Every two-word capitalised name seen (stoplist removes service, month, UI and street words; candidate list, not guaranteed people)

| name | mentions | screens | prototypes | example screens |
|---|---|---|---|---|
| Christopher Bishop | 47 | 44 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Nick Larson | 50 | 34 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Amy Dawson | 42 | 32 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Paul Anderson | 39 | 31 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Andrea Dalton | 38 | 29 | A,B,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 004-office-ryan-1440-nav-requests.txt [A-desktop] |
| Bryan Foster | 30 | 29 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Christopher Hayes | 24 | 23 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Megan Grant | 22 | 22 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Josh Keller | 22 | 22 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Cory Hayes | 22 | 22 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Chris Dawson | 21 | 21 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Greg Olsen | 15 | 15 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Dale Whitaker | 26 | 15 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Nora Quinn | 14 | 14 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Dana Cho | 15 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| Ravi Shah | 17 | 14 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| Hal Reed | 16 | 13 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Jair Owens | 11 | 11 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Paul Vance | 11 | 11 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Ana Ruiz | 17 | 11 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Beth Orr | 13 | 10 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Marcus Bell | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Lindsey Coleman | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Andy Larson | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Ricky Keller | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Kelly Nolan | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Reese Holloway | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Joe Alvarez | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Sam Ortiz | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Priya Shah | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Tom Becker | 10 | 10 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Ivy Lund | 9 | 9 | A,C | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 006-office-ryan-1440-nav-jobs.txt [A-desktop] |
| Owen Pratt | 7 | 7 | A,C | 001-office-ryan-1440-nav-home.txt [A-desktop]; 003-office-ryan-1440-nav-customers.txt [A-desktop] |
| Gus Pratt | 7 | 7 | A,C | 006-office-ryan-1440-nav-jobs.txt [A-desktop]; 040-office-ryan-1440-new-job.txt [A-desktop] |
| Abby Reed | 4 | 4 | A,C | 004-ryan-admin-375-messages.txt [A-phone]; 20-messages-tab.txt [C-ryan-375] |
| Priya Nair | 3 | 3 | A | 003-office-ryan-1440-nav-customers.txt [A-desktop]; 044-office-ryan-1440-customers-show-archived [A-desktop] |
| Rosa Delgado | 7 | 3 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop]; 026-office-ryan-1440-record-request-rosa-del [A-desktop] |
| Hunter Pro | 3 | 3 | B | 129-s13-details.txt [B-phone]; 130-s13-details-lower.txt [B-phone] |
| Katie Baker | 2 | 2 | A,C | 004-ryan-admin-375-messages.txt [A-phone]; 20-messages-tab.txt [C-ryan-375] |
| Kevin Marsh | 1 | 1 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop] |
| Tom Ellis | 1 | 1 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop] |
| Ben Harlan | 1 | 1 | A | 004-office-ryan-1440-nav-requests.txt [A-desktop] |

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
| Ryan Garner | 11 | 0 | 6 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Ryan | 49 | 35 | 19 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Aaron Lee | 7 | 0 | 6 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Aaron | 19 | 0 | 20 | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| Tech Two | 2 | 0 | 0 | 031-office-ryan-1440-record-job-one-off-spri [A-desktop] |
| Second truck | 0 | 0 | 0 |  |
| Hannah Garner | 1 | 0 | 0 | 009-office-ryan-1440-nav-settings.txt [A-desktop] |
| Hannah | 5 | 0 | 0 | 009-office-ryan-1440-nav-settings.txt [A-desktop] |
| Hannahn.garner | 0 | 0 | 0 |  |

### 1d. Per customer name, every address, zone count and phone number on any screen that names them (screens are whole pages, so other people's addresses on the same screen also appear: treat as co-occurrence, with counts)

| customer | addresses (screens) | zone counts (screens) | phones (screens) |
|---|---|---|---|
| Abby Reed | 267 Meadowlark Ln (2); 312 Cherry Ave (2); 480 Briggs St (2); 100 Briggs St (2); 154 Aspen Ct (2); 206 Coal Creek Dr (2); 422 Coal Creek Dr (2); 588 Cherry Ave (2); 153 Weld County Rd (2); 792 Cherry Ave (2) |  | (970) 555-6143 (2) |
| Amy Dawson | 480 Briggs St (11); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (15); 208 Briggs St (13); 792 Cherry Ave (15); 422 Coal Creek Dr (14); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (31); 206 Coal Creek Dr (27); 153 Weld County Rd (26); 312 Cherry Ave (27); 365 Pine St (21); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-0123 (1) |
| Ana Ruiz | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 00 Willow Dr (1); 30 Birch Ln (1); 00 Weld County Rd (1); 30 Aspen Ct (1); 00 Briggs St (1); 45 Cherry Ave (1); 00 Coal Creek Dr (1); 30 Coal Creek Dr (1); 30 Weld County Rd (1); 45 Pine St (1); 00 Pine St (1); 00 Aspen Ct (1); 00 Meadowlark Ln (1) |  | (970) 555-0123 (1) |
| Andrea Dalton | 480 Briggs St (28); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (11); 208 Briggs St (9); 792 Cherry Ave (11); 422 Coal Creek Dr (11); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (11); 206 Coal Creek Dr (11); 153 Weld County Rd (11); 312 Cherry Ave (11); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 267 Meadowlark Ln (2); 588 Cherry Ave (2) | 8 (7) | (970) 555-0123 (12); (970) 692-7270 (5) |
| Andy Larson | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Beth Orr | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 77 Aspen Way (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 9 Laurel St (3); 33 Aspen Ct (6); 12 Elk Ct (3); 40 Hill St (3); 8 Willow Dr (3); 70 Ridge Rd (1) |  | (970) 555-0159 (3) |
| Bryan Foster | 480 Briggs St (11); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (21); 208 Briggs St (19); 792 Cherry Ave (28); 422 Coal Creek Dr (20); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (15); 206 Coal Creek Dr (21); 153 Weld County Rd (12); 312 Cherry Ave (12); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-0123 (1) |
| Chris Dawson | 480 Briggs St (11); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (20); 208 Briggs St (18); 792 Cherry Ave (20); 422 Coal Creek Dr (19); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (15); 206 Coal Creek Dr (17); 153 Weld County Rd (12); 312 Cherry Ave (12); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-0123 (1) |
| Christopher Bishop | 480 Briggs St (11); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (12); 208 Briggs St (11); 792 Cherry Ave (12); 422 Coal Creek Dr (11); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (29); 206 Coal Creek Dr (43); 153 Weld County Rd (32); 312 Cherry Ave (29); 365 Pine St (23); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-0123 (1) |
| Christopher Hayes | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (18); 208 Briggs St (22); 792 Cherry Ave (18); 422 Coal Creek Dr (17); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (13); 206 Coal Creek Dr (16); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Cory Hayes | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (21); 206 Coal Creek Dr (21); 153 Weld County Rd (20); 312 Cherry Ave (21); 365 Pine St (21); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Dale Whitaker | 480 Briggs St (9); 91 Main St (9); 212 Main St (14); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) | 6 (2) | (970) 555-0140 (5); (970) 555-0123 (1) |
| Dana Cho | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (10); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1); (970) 555-0171 (1) |
| Greg Olsen | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Gus Pratt | 480 Briggs St (7); 9 Laurel St (7); 91 Main St (7); 212 Main St (7); 51 Shadow Ln (7); 22 Pine St (7); 7 Oak Ct (7); 5 Birch Ln (7); 14 Aspen Dr (7); 18 Cedar Way (7); 330 Elm Dr (7); 600 Hill Rd (7); 41 Cottonwood Dr (7); 9 Meadow Ln (7); 70 Ridge Rd (7); 12 Elk Ct (7); 8 Willow Dr (7); 154 Aspen Ct (7); 208 Briggs St (7); 792 Cherry Ave (7); 422 Coal Creek Dr (7); 105 Weld County Rd (7); 845 Pine St (7); 103 Main St (7); 852 Cherry Ave (7); 736 Briggs St (7); 100 Briggs St (7); 206 Coal Creek Dr (7); 153 Weld County Rd (7); 312 Cherry Ave (7); 365 Pine St (7); 418 Aspen Ct (7); 471 Meadowlark Ln (7); 77 Aspen Way (1); 33 Aspen Ct (1); 40 Hill St (1) |  | (970) 555-0123 (1) |
| Hal Reed | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (12); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0162 (3); (970) 555-0123 (1) |
| Hunter Pro | 480 Briggs St (3) |  | (970) 692-7270 (3) |
| Ivy Lund | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Jair Owens | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Joe Alvarez | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Josh Keller | 480 Briggs St (11); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (19); 208 Briggs St (17); 792 Cherry Ave (19); 422 Coal Creek Dr (21); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (14); 206 Coal Creek Dr (16); 153 Weld County Rd (11); 312 Cherry Ave (11); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-0123 (1) |
| Katie Baker | 267 Meadowlark Ln (2); 312 Cherry Ave (2); 480 Briggs St (2); 100 Briggs St (2); 154 Aspen Ct (2); 206 Coal Creek Dr (2); 422 Coal Creek Dr (2); 588 Cherry Ave (2); 153 Weld County Rd (2); 792 Cherry Ave (2) |  |  |
| Kelly Nolan | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Lindsey Coleman | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Marcus Bell | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Megan Grant | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (21); 208 Briggs St (21); 792 Cherry Ave (21); 422 Coal Creek Dr (20); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (14); 206 Coal Creek Dr (15); 153 Weld County Rd (11); 312 Cherry Ave (11); 365 Pine St (10); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Nick Larson | 480 Briggs St (11); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (12); 208 Briggs St (10); 792 Cherry Ave (12); 422 Coal Creek Dr (11); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (26); 206 Coal Creek Dr (26); 153 Weld County Rd (32); 312 Cherry Ave (26); 365 Pine St (20); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 00 Willow Dr (1); 30 Birch Ln (1); 00 Weld County Rd (1); 30 Aspen Ct (1); 00 Briggs St (1); 45 Cherry Ave (1); 00 Coal Creek Dr (1); 30 Coal Creek Dr (1); 30 Weld County Rd (1); 45 Pine St (1); 00 Pine St (1); 00 Aspen Ct (1); 00 Meadowlark Ln (1); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-0123 (1) |
| Nora Quinn | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 00 Willow Dr (1); 30 Birch Ln (1); 00 Weld County Rd (1); 30 Aspen Ct (1); 00 Briggs St (1); 45 Cherry Ave (1); 00 Coal Creek Dr (1); 30 Coal Creek Dr (1); 30 Weld County Rd (1); 45 Pine St (1); 00 Pine St (1); 00 Aspen Ct (1); 00 Meadowlark Ln (1) |  | (970) 555-0123 (1) |
| Owen Pratt | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 77 Aspen Way (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 9 Laurel St (3); 33 Aspen Ct (3); 12 Elk Ct (3); 40 Hill St (3); 8 Willow Dr (3); 70 Ridge Rd (1) |  |  |
| Paul Anderson | 480 Briggs St (11); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (12); 208 Briggs St (10); 792 Cherry Ave (12); 422 Coal Creek Dr (11); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (28); 206 Coal Creek Dr (28); 153 Weld County Rd (26); 312 Cherry Ave (30); 365 Pine St (22); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 267 Meadowlark Ln (2); 588 Cherry Ave (2) |  | (970) 555-0123 (1); (970) 555-1148 (2) |
| Paul Vance | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (10); 206 Coal Creek Dr (10); 153 Weld County Rd (10); 312 Cherry Ave (10); 365 Pine St (10); 418 Aspen Ct (10); 471 Meadowlark Ln (10); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Priya Nair | 480 Briggs St (3); 91 Main St (3); 212 Main St (3); 77 Aspen Way (3); 41 Cottonwood Dr (3); 9 Meadow Ln (3); 154 Aspen Ct (3); 208 Briggs St (3); 792 Cherry Ave (3); 422 Coal Creek Dr (3); 105 Weld County Rd (3); 845 Pine St (3); 103 Main St (3); 852 Cherry Ave (3); 736 Briggs St (3); 100 Briggs St (3); 206 Coal Creek Dr (3); 153 Weld County Rd (3); 312 Cherry Ave (3); 365 Pine St (3); 418 Aspen Ct (3); 471 Meadowlark Ln (3); 51 Shadow Ln (3); 22 Pine St (3); 7 Oak Ct (3); 5 Birch Ln (3); 14 Aspen Dr (3); 18 Cedar Way (3); 330 Elm Dr (3); 600 Hill Rd (3); 9 Laurel St (3); 33 Aspen Ct (3); 12 Elk Ct (3); 40 Hill St (3); 8 Willow Dr (3); 70 Ridge Rd (1) |  |  |
| Priya Shah | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Ravi Shah | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7); 00 Willow Dr (1); 30 Birch Ln (1); 00 Weld County Rd (1); 30 Aspen Ct (1); 00 Briggs St (1); 45 Cherry Ave (1); 00 Coal Creek Dr (1); 30 Coal Creek Dr (1); 30 Weld County Rd (1); 45 Pine St (1); 00 Pine St (1); 00 Aspen Ct (1); 00 Meadowlark Ln (1) |  | (970) 555-0123 (1) |
| Reese Holloway | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Ricky Keller | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Rosa Delgado | 212 Spruce Ct (2) |  | (970) 555-0166 (2) |
| Sam Ortiz | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |
| Tom Becker | 480 Briggs St (9); 91 Main St (9); 212 Main St (9); 77 Aspen Way (3); 41 Cottonwood Dr (9); 9 Meadow Ln (9); 154 Aspen Ct (9); 208 Briggs St (9); 792 Cherry Ave (9); 422 Coal Creek Dr (9); 105 Weld County Rd (9); 845 Pine St (9); 103 Main St (9); 852 Cherry Ave (9); 736 Briggs St (9); 100 Briggs St (9); 206 Coal Creek Dr (9); 153 Weld County Rd (9); 312 Cherry Ave (9); 365 Pine St (9); 418 Aspen Ct (9); 471 Meadowlark Ln (9); 51 Shadow Ln (9); 22 Pine St (9); 7 Oak Ct (9); 5 Birch Ln (9); 14 Aspen Dr (9); 18 Cedar Way (9); 330 Elm Dr (9); 600 Hill Rd (9); 9 Laurel St (9); 33 Aspen Ct (3); 12 Elk Ct (9); 40 Hill St (3); 8 Willow Dr (9); 70 Ridge Rd (7) |  | (970) 555-0123 (1) |

## 2. Time ranges and stale time words

Total range hits: 123. By kind: customer screen 0; staff screen, customer-facing text 0; staff screen 123.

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
| staff screen | A desktop | 9:00 to 11:00 am | Wed, Nov 11, 9:00 to 11:00 am | 038-office-ryan-1440-visit-from-schedule.txt [A-desktop] |
| staff screen | A desktop | 9:00 to 9:30 am | Mon, Nov 9, 9:00 to 9:30 am | 039-office-ryan-1440-visit-from-schedule-a-d [A-desktop] |
| staff screen | A phone | 8:30 to 9 am | 8:30 to 9 am | 001-ryan-admin-375-home.txt [A-phone] |
| staff screen | A phone | 10 to 10:30 am | 10 to 10:30 am | 001-ryan-admin-375-home.txt [A-phone] |
| staff screen | A phone | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 001-ryan-admin-375-home.txt [A-phone] |
| staff screen | A phone | 2:30 to 3 pm | 2:30 to 3 pm | 001-ryan-admin-375-home.txt [A-phone] |
| staff screen | A phone | 4 to 4:30 pm | 4 to 4:30 pm | 001-ryan-admin-375-home.txt [A-phone] |
| staff screen | A phone | 11:45 am to 1:45 pm | 11:45 am to 1:45 pm | 002-ryan-admin-375-schedule.txt [A-phone] |
| staff screen | A phone | 8 to 8:30 am | 8 to 8:30 am | 005-tech-aaron-375-home.txt [A-phone] |
| staff screen | A phone | 11:30 am to 12 pm | 11:30 am to 12 pm | 005-tech-aaron-375-home.txt [A-phone] |
| staff screen | A phone | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 005-tech-aaron-375-home.txt [A-phone] |
| staff screen | A phone | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 005-tech-aaron-375-home.txt [A-phone] |
| staff screen | A phone | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 005-tech-aaron-375-home.txt [A-phone] |
| staff screen | A phone | 11:30 am to 12 pm | 11:30 am to 12 pm | 006-tech-aaron-375-schedule.txt [A-phone] |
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
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 28-job-page.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 28-job-page.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 2:45 to 3:15 pm | 2:45 to 3:15 pm | 28-job-page.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 3:45 to 4:15 pm | 3:45 to 4:15 pm | 28-job-page.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 11:30 am to 12 pm | 11:30 am to 12 pm | 31-schedule-tab.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 32-open-a-stop.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 33-directions.txt [C-tech-375] |
| staff screen | C Aaron/tech 375 | 12:30 to 2:30 pm | 12:30 to 2:30 pm | 34-people-control.txt [C-tech-375] |

| phrase | A screens | B screens | C screens | examples |
|---|---|---|---|---|
| window | 5 | 0 | 0 | "Blowout window opens from October 5 to October 1" 009-office-ryan-1440-nav-settings.txt [A-desktop] \|\| "A visit whose window is open now or opens within this many days takes " 016-office-ryan-1440-settings-services.txt [A-desktop] \|\| "Blowout window opens from October 5 to October 1" 017-office-ryan-1440-settings-billing.txt [A-desktop] |
| We'll text you the time | 0 | 0 | 0 |  |
| tell you the day. (no 'and time') | 0 | 0 | 0 |  |
| Any time | 0 | 1 | 0 | ". We'll also email you tips and offers. You can turn that off any time" 025-s4-book-again-contact.txt [B-phone] |
| between N and N | 0 | 0 | 0 |  |
| Time window | 0 | 0 | 0 |  |

## 3. State words (screens containing the word, total occurrences)

| word | A desktop | A phone | B | C |
|---|---|---|---|---|
| Done | 0 screens / 0 | 0 screens / 0 | 7 screens / 11 (e.g. 041-s7-visits-list.txt [B-phone]) | 1 screens / 1 (e.g. 35-people-control.txt [C-ryan-375]) |
| Complete / Completed | 21 screens / 136 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 2 screens / 4 (e.g. 001-ryan-admin-375-home.txt [A-phone]) | 4 screens / 4 (e.g. 005-s2-empty-home-new-customer-april.txt [B-phone]) | 23 screens / 48 (e.g. 01-home.txt [C-ryan-375]) |
| Late | 11 screens / 12 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 8 screens / 30 (e.g. 094-s11-pass-january-preferences.txt [B-phone]) | 5 screens / 5 (e.g. 06-needs-line.txt [C-ryan-375]) |
| Past its window | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Past due | 46 screens / 80 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 0 screens / 0 | 1 screens / 1 (e.g. 037-s6-home-invoice-past-due.txt [B-phone]) | 1 screens / 4 (e.g. 27-search-chip-jobs.txt [C-ryan-375]) |
| Overdue | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Unpaid | 25 screens / 48 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 2 screens / 3 (e.g. 001-ryan-admin-375-home.txt [A-phone]) | 7 screens / 7 (e.g. 007-s2-empty-home-invoice-waiting.txt [B-phone]) | 11 screens / 16 (e.g. 01-home.txt [C-ryan-375]) |
| Owed | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Canceled | 8 screens / 9 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 0 screens / 0 | 2 screens / 4 (e.g. 059-s8-visit-canceled.txt [B-phone]) | 1 screens / 1 (e.g. 27-search-chip-jobs.txt [C-ryan-375]) |
| Cancelled | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| stop / stops | 4 screens / 9 (e.g. 018-office-ryan-1440-settings-messages.txt [A-desktop]) | 2 screens / 8 (e.g. 002-ryan-admin-375-schedule.txt [A-phone]) | 2 screens / 2 (e.g. 029-s5-texts-top.txt [B-phone]) | 6 screens / 17 (e.g. 19-not-done-moved.txt [C-ryan-375]) |
| visit / visits | 37 screens / 177 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 4 screens / 10 (e.g. 001-ryan-admin-375-home.txt [A-phone]) | 100 screens / 258 (e.g. 005-s2-empty-home-new-customer-april.txt [B-phone]) | 44 screens / 96 (e.g. 01-home.txt [C-ryan-375]) |
| Bill / Billing / bill | 20 screens / 40 (e.g. 006-office-ryan-1440-nav-jobs.txt [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 5 screens / 7 (e.g. 25-search-customer.txt [C-ryan-375]) |
| Invoice | 46 screens / 135 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 1 screens / 1 (e.g. 003-ryan-admin-375-search.txt [A-phone]) | 13 screens / 22 (e.g. 029-s5-texts-top.txt [B-phone]) | 9 screens / 12 (e.g. 11-mark-complete.txt [C-ryan-375]) |
| truck | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| trip | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| request | 46 screens / 72 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 1 screens / 1 (e.g. 003-ryan-admin-375-search.txt [A-phone]) | 4 screens / 4 (e.g. 013-s3-book-service-step.txt [B-phone]) | 3 screens / 4 (e.g. 23-search-tab.txt [C-ryan-375]) |
| job | 46 screens / 259 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 2 screens / 2 (e.g. 003-ryan-admin-375-search.txt [A-phone]) | 0 screens / 0 | 40 screens / 52 (e.g. 03-activity-row.txt [C-ryan-375]) |
| Scheduled | 17 screens / 98 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 2 screens / 7 (e.g. 001-ryan-admin-375-home.txt [A-phone]) | 0 screens / 0 | 12 screens / 52 (e.g. 01-home.txt [C-ryan-375]) |
| Unscheduled | 20 screens / 53 (e.g. 002-office-ryan-1440-nav-schedule.txt [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 1 screens / 3 (e.g. 27-search-chip-jobs.txt [C-ryan-375]) |
| Active | 14 screens / 121 (e.g. 003-office-ryan-1440-nav-customers.txt [A-desktop]) | 0 screens / 0 | 0 screens / 0 | 8 screens / 8 (e.g. 09-on-my-way.txt [C-ryan-375]) |
| Skipped | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 | 0 screens / 0 |
| Paid | 22 screens / 125 (e.g. 001-office-ryan-1440-nav-home.txt [A-desktop]) | 4 screens / 4 (e.g. 001-ryan-admin-375-home.txt [A-phone]) | 13 screens / 19 (e.g. 041-s7-visits-list.txt [B-phone]) | 19 screens / 33 (e.g. 01-home.txt [C-ryan-375]) |

Words that should not be on customer screens (B), with lines:

| word | line | file |
|---|---|---|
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

Dollar amounts found: 852. Flagged against the catalogue: 2.

### 4a. Flagged amounts

| prototype | amount | service word | line | zones on screen | flag | file |
|---|---|---|---|---|---|---|
| A desktop | $240 | turn-on | Paid in full. $240 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 033-office-ryan-1440-record-job-season-pass- [A-desktop] |
| A desktop | $240 | turn-on | Paid in full. $240 charged to the card: Fall blowout and Spring turn-on. | 6 | NOT derivable: turn-on is 145 +10/zone over 8 | 034-office-ryan-1440-record-job-season-pass- [A-desktop] |

### 4b. Every distinct service and amount on a line together

| service word | amount | lines | prototypes | flag | example |
|---|---|---|---|---|---|
| blowout | $105 | 12 | A phone, C Ryan 375, C Aaron/tech 375 |  | 001-ryan-admin-375-home.txt [A-phone] |
| blowout | $115 | 9 | A desktop, A phone, C Aaron/tech 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| blowout | $145 | 1 | A desktop |  | 018-office-ryan-1440-settings-messages.txt [A-desktop] |
| blowout | $95 | 41 | A desktop, A phone, C Ryan 375, C Aaron/tech 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| inspection | $145 | 12 | B phone |  | 081-s11-pass-april-first-screen.txt [B-phone] |
| lights | $1,200, | 1 | B phone |  | 133-s14-the-quote-text.txt [B-phone] |
| lights | $1,200 | 5 | A desktop |  | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| lights | $200 | 2 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| lights | $300 | 4 | A desktop, B phone |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| lights | $750 | 2 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| pass | $0 | 1 | A desktop |  | 008-office-ryan-1440-nav-reports.txt [A-desktop] |
| pass | $240 | 1 | A desktop |  | 008-office-ryan-1440-nav-reports.txt [A-desktop] |
| repair | $0 | 2 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $1,150 | 2 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $145, | 7 | B phone |  | 029-s5-texts-top.txt [B-phone] |
| repair | $145 | 35 | A desktop, A phone, B phone, C Ryan 375, C Aaron/tech 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| repair | $620 | 4 | A desktop |  | 005-office-ryan-1440-nav-quotes.txt [A-desktop] |
| repair | $860 | 3 | A desktop |  | 001-office-ryan-1440-nav-home.txt [A-desktop] |
| turn-on | $145, | 3 | A desktop |  | 035-office-ryan-1440-record-invoice-inv-2026 [A-desktop] |
| turn-on | $145 | 13 | A desktop, A phone, C Ryan 375 |  | 007-office-ryan-1440-nav-invoices.txt [A-desktop] |
| turn-on | $240 | 2 | A desktop | NOT derivable: turn-on is 145 +10/zone over 8 | 033-office-ryan-1440-record-job-season-pass- [A-desktop] |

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

Weekday+date strings found: 287. Matching neither 2026 nor 2027: 0.

### 5a. Weekday/date mismatches

| prototype | date | years where that weekday matches | flag | line | file |
|---|---|---|---|---|---|

### 5b. Every distinct weekday+date string, per prototype, with the year(s) it is valid in

| prototype | date | valid years | count |
|---|---|---|---|
| A desktop | Fri, Nov 13 | 2026 | 26 |
| A desktop | Friday, November 13 | 2026 | 1 |
| A desktop | Mon, May 3 | 2027 | 12 |
| A desktop | Mon, Nov 16 | 2026 | 27 |
| A desktop | Mon, Nov 9 | 2026 | 2 |
| A desktop | Mon, Oct 12 | 2026 | 2 |
| A desktop | Thu, Nov 12 | 2026 | 11 |
| A desktop | Thursday, November 12 | 2026 | 3 |
| A desktop | Tue, Apr 28 | 2026 | 6 |
| A desktop | Tue, Nov 10 | 2026 | 1 |
| A desktop | Tue, Nov 24 | 2026 | 1 |
| A desktop | Tue, Nov 3 | 2026 | 2 |
| A desktop | Wed, Nov 11 | 2026 | 7 |
| A desktop | Wed, Nov 18 | 2026 | 14 |
| A phone | Thursday, November 12 | 2026 | 7 |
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
| C Aaron/tech 375 | Fri, Nov 13 | 2026 | 8 |
| C Aaron/tech 375 | Friday, November 13 | 2026 | 1 |
| C Aaron/tech 375 | Mon, Nov 16 | 2026 | 2 |
| C Aaron/tech 375 | Monday, November 9 | 2026 | 1 |
| C Aaron/tech 375 | Thursday, November 12 | 2026 | 11 |
| C Aaron/tech 375 | Tuesday, April 28 | 2026 | 2 |
| C Aaron/tech 375 | Tuesday, June 9 | 2026 | 6 |
| C Aaron/tech 375 | Tuesday, November 10 | 2026 | 1 |
| C Aaron/tech 375 | Wed, Nov 11 | 2026 | 1 |
| C Aaron/tech 375 | Wed, Nov 18 | 2026 | 1 |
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
| A phone | Today | 002-ryan-admin-375-schedule.txt [A-phone] |
| A phone | Today's visits | 002-ryan-admin-375-schedule.txt [A-phone] |
| A phone | 2 ahead today | 002-ryan-admin-375-schedule.txt [A-phone] |
| A phone | 2 complete today | 002-ryan-admin-375-schedule.txt [A-phone] |
| A phone | 3 ahead today | 006-tech-aaron-375-schedule.txt [A-phone] |
| A phone | 1 complete today | 006-tech-aaron-375-schedule.txt [A-phone] |
| B phone | Today, 8:12 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today, 11:30 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today, 11:31 am | 029-s5-texts-top.txt [B-phone] |
| B phone | Today | 029-s5-texts-top.txt [B-phone] |
| C Ryan 375 | Today | 02-activity.txt [C-ryan-375] |
| C Ryan 375 | Today's visits | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 1 ahead today | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 3 complete today | 19-not-done-moved.txt [C-ryan-375] |
| C Ryan 375 | 4 ahead today | 35-people-control.txt [C-ryan-375] |
| C Ryan 375 | 4 complete today | 35-people-control.txt [C-ryan-375] |
| C Aaron/tech 375 | Today | 02-activity.txt [C-tech-375] |
| C Aaron/tech 375 | Today's visits | 19-not-done-moved.txt [C-tech-375] |
| C Aaron/tech 375 | 1 ahead today | 19-not-done-moved.txt [C-tech-375] |
| C Aaron/tech 375 | 2 complete today | 19-not-done-moved.txt [C-tech-375] |
| C Aaron/tech 375 | Today, 2:45 pm, 312 Cherry Ave | 21-messages-thread.txt [C-tech-375] |
| C Aaron/tech 375 | 3 ahead today | 31-schedule-tab.txt [C-tech-375] |
| C Aaron/tech 375 | 1 complete today | 31-schedule-tab.txt [C-tech-375] |

### 5d. Blowout dated outside Sep to Nov; turn-on dated outside Apr 15 to May 31; invoice 'due' before 'sent'

| prototype | check | date | line | file |
|---|---|---|---|---|
| A desktop | blowout | May 21 | The words customers read for the day of a visit, and the invoice reminder text. Placeholders: {first | 018-office-ryan-1440-settings-messages.txt [A-desktop] |

Past dates shown as upcoming cannot be decided from text alone: compare 5c's 'today' with 5b by hand, per prototype.

## 6. Navigation labels

| where | labels in order |
|---|---|
| A desktop sidebar order | Home > Schedule > Customers > Requests > 2 new > Quotes > 2 waiting > Jobs > Invoices > 4 past due > Reports > Settings > RG > Ryan |
| A-desktop nav (DOM) | {"sidebar":["Home","Schedule","Customers","Requests 2 new 2","Quotes 2 waiting 2","Jobs","Invoices 4 past due 4","Reports","Settings"]} |
| A-phone nav (DOM) | {"tabBar":["Home","Schedule","Search","2 waiting 2 Messages"],"moreSheet":["Notifications","Sign out","Close"]} |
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
| A desktop | 46 | 59 | 16 | 21 | 0 | 0 | 0 | 0 | 0 |
| A phone | 8 | 19 | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| B phone | 168 | 204 | 41 | 0 | 1 | 0 | 0 | 0 | 0 |
| B desktop | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| C ryan 375 | 35 | 45 | 13 | 0 | 0 | 0 | 0 | 0 | 0 |
| C tech 375 | 34 | 58 | 13 | 0 | 0 | 0 | 0 | 0 | 0 |
| C ryan 320 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| C tech 320 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| C ryan 1440 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| C tech 1440 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

### 8. Worst 20 screens by overflow

| group | step | count | first examples | file |
|---|---|---|---|---|
| A desktop | Schedule, Map panel | 9 | spill div[data-slot=hour-gutter] "8 am 9 am 10 am 11 am 12 pm 1 pm 2 pm 3 pm 4 pm" ; spill div.flex.flex-col "Mon 9 Tue 10 Wed 11 Thu 12 Fri 13 10 am 3 11:45 am 4 2:30 pm" ; spill div.group.relative "Visit 1, 8:30 am, Ch | 014-office-ryan-1440-schedule-map-panel.jpg |
| A phone | Home | 8 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" | 005-tech-aaron-375-home.jpg |
| C tech 375 | home | 8 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" | 01-home.jpg |
| A desktop | nav Home | 7 | spill div.group.relative "10 am" ; spill div.group.relative "3 11:45 am" ; spill div.group.relative "8 am" | 001-office-ryan-1440-nav-home.jpg |
| A phone | Home | 7 | spill button[data-slot=button] "4" ; spill div[data-slot=field-shell] "8:30 am 10 am 3 11:45 am 4 2:30 pm 5 4 pm 10 visits · $1,090" ; spill div.w-full.px-0 "8:30 am 10 am 3 11:45 am 4 2:30 pm 5 4 pm 10 visits · $1,090" | 001-ryan-admin-375-home.jpg |
| C ryan 375 | home | 7 | spill button[data-slot=button] "4" ; spill div[data-slot=field-shell] "8:30 am 10 am 3 11:45 am 4 2:30 pm 5 4 pm 10 visits · $1,090" ; spill div.w-full.px-0 "8:30 am 10 am 3 11:45 am 4 2:30 pm 5 4 pm 10 visits · $1,090" | 01-home.jpg |
| C tech 375 | back-home | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 04-back-home.jpg |
| C tech 375 | more | 7 | spill div[data-slot=field-shell] "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.w-full.px-0 "2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of 5 co" ; spill div.group.relative "Visit 1,  | 05-more.jpg |
| C tech 375 | needs-action-row | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 07-needs-action-row.jpg |
| C tech 375 | home-again | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 08-home-again.jpg |
| C tech 375 | job-page | 7 | spill button[data-slot=button] "2" ; spill div[data-slot=field-shell] "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" ; spill div.w-full.px-0 "8 am 2 11:30 am 3 12:30 pm 4 2:45 pm 5 3:45 pm 5 visits 1 of" | 28-job-page.jpg |
| A desktop | nav Settings | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 009-office-ryan-1440-nav-settings.jpg |
| A desktop | Settings, Services | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 016-office-ryan-1440-settings-services.jpg |
| A desktop | Settings, Billing | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 017-office-ryan-1440-settings-billing.jpg |
| A desktop | Settings, Messages | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 018-office-ryan-1440-settings-messages.jpg |
| A desktop | Settings, API keys | 6 | spill div[data-slot=tabs-list] "People Services Billing Messages API keys" ; spill button#radix-_r_13_-trigger-people[data-slot=tabs-trigger] "People" ; spill button#radix-_r_13_-trigger-services[data-slot=tabs-trigger]  | 019-office-ryan-1440-settings-api-keys.jpg |
| B phone | 2 empty Home pass every visit done | 6 | past-viewport div[data-slot=pass-card-sheen] "" ; past-viewport div.absolute.inset-0 "" ; past-viewport div.absolute.inset-0 "" | 009-s2-empty-home-pass-every-visit-done.jpg |
| B phone | 6 Home we ask when | 6 | past-viewport div[data-slot=pass-card-sheen] "" ; past-viewport div.absolute.inset-0 "" ; past-viewport div.absolute.inset-0 "" | 032-s6-home-we-ask-when.jpg |
| B phone | 6 Home visit canceled | 6 | past-viewport div[data-slot=pass-card-sheen] "" ; past-viewport div.absolute.inset-0 "" ; past-viewport div.absolute.inset-0 "" | 034-s6-home-visit-canceled.jpg |
| B phone | 6 Home just bought a pass | 6 | past-viewport div[data-slot=pass-card-sheen] "" ; past-viewport div.absolute.inset-0 "" ; past-viewport div.absolute.inset-0 "" | 035-s6-home-just-bought-a-pass.jpg |

### 8. Worst 20 screens by ellipsis-clipped text

| group | step | count | first examples | file |
|---|---|---|---|---|
| A desktop | record invoice (INV-2026-0003) | 4 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block | 035-office-ryan-1440-record-invoice-inv-2026-0003-.jpg |
| A desktop | record invoice (INV-2026-0003) > primary "Send a p | 4 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block | 036-office-ryan-1440-record-invoice-inv-2026-0003-primary-send-a-paymen.jpg |
| A desktop | record invoice (INV-2026-0003) > More menu | 4 | span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block.truncate "Trailhead: a reminder that your $145 invoice for the spring turn-on was due May " ; span.block | 037-office-ryan-1440-record-invoice-inv-2026-0003-more-menu.jpg |
| A desktop | record job, one-off (Sprinkler repair) | 2 | span.block.truncate "Receipt: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: your repair is Wed, Nov 18." | 031-office-ryan-1440-record-job-one-off-sprinkler-repair-.jpg |
| A desktop | record job, one-off (Sprinkler repair) > More menu | 2 | span.block.truncate "Receipt: $145 for your repair at 480 Briggs St" ; span.block.truncate "Trailhead: your repair is Wed, Nov 18." | 032-office-ryan-1440-record-job-one-off-sprinkler-repair-more-menu.jpg |
| A desktop | record customer, season pass holder (Dale Whitaker | 1 | span.block.truncate "Your Season Pass is reserved: TH-2027-0011" | 023-office-ryan-1440-record-customer-season-pass-holder-dale-whitaker-.jpg |
| A desktop | record customer, season pass holder (Dale Whitaker | 1 | span.block.truncate "Your Season Pass is reserved: TH-2027-0011" | 024-office-ryan-1440-record-customer-season-pass-holder-dale-whitaker-p.jpg |
| A desktop | record customer, season pass holder (Dale Whitaker | 1 | span.block.truncate "Your Season Pass is reserved: TH-2027-0011" | 025-office-ryan-1440-record-customer-season-pass-holder-dale-whitaker-m.jpg |
| A desktop | record job, Season Pass (Season Pass TH-2026-0003) | 1 | span.block.truncate "Your Season Pass is reserved: TH-2026-0003" | 033-office-ryan-1440-record-job-season-pass-season-pass-th-2026-0003-.jpg |
| A desktop | record job, Season Pass (Season Pass TH-2026-0003) | 1 | span.block.truncate "Your Season Pass is reserved: TH-2026-0003" | 034-office-ryan-1440-record-job-season-pass-season-pass-th-2026-0003-mo.jpg |

### 8. Worst 20 screens by targets under 44x44 (phone widths)

| group | step | count | first examples | file |
|---|---|---|---|---|
| B phone | 6 Home we ask when | 1 | Fall blowout 156x43 | 032-s6-home-we-ask-when.jpg |

### 8. Worst 20 screens by controls with no accessible name

| group | step | count | first examples | file |
|---|---|---|---|---|

(36 aborted module or index.json fetches caused by the harness reloading the story were dropped from the error counts; the Storybook dev server's own 404 for vite-inject-mocker-entry.js is also excluded.)

### 8. Screens with console or network errors

| group | step | errors | file |
|---|---|---|---|

## 7. Controls that do nothing
