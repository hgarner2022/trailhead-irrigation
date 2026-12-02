# Field design critique loop (Dec 1 2026)

Screenshots at 375 wide in Storybook, looked at after each change. Files: `<screen>-round1`, `-round2`, `-round3`.

## My day
Round 1: the hero card and the list both showed stop 2, every row wore a "Scheduled" pill, and the progress line floated away from the title. Fix: the hero is the current stop and the list is the other stops (3, 4, 5, with the done ones in their own group), no pill unless the state is not the expected one (a done row says its money word), the street leads each row with the admin's town colour bar, and the progress bar sits on one row with "1 of 5 done". Round 2: the hero reads as the hero (window top right, street the biggest thing, customer, service and town under it) but the top accent border looked clipped; replaced by a soft border and shadow, and the way in is ONE tinted box (code and Copy, the access sentence under it). Round 3: the screen and the office phone Today (compare-*.jpg) share header, cards, colour bars, tab bar and button; no travel time is drawn because the admin's Today has none.

## Visit
Round 1: the Active pill sat alone on a row; the checklist boxes were oversized. Fix: pill inline with the customer line, 24 pt boxes in 48 pt rows. Round 2: the gate row and Directions, Call and Text match the hero. Round 3: nothing wasted above the first action.

## Collect
Round 1: a large empty page, "Paid another way" a bare white bar. Fix: the amount and every method in one card, the likely method chosen and the others as a flat row (Check, Venmo, Cash), the pinned primary says what it does. Round 2: the empty page remains by design (the thumb zone is the bar). Round 3: "Amount received" and "Record without notifying" added from the office.

## Book a job
Round 1: customer, service, day only. Fix: Zones, Who and Notes from the office's New job; the pinned primary is the confirm ("Book and text Amy"). Round 2 and 3: the sheet keeps one primary and a quiet Cancel.

## Send a quote
Round 1 (Hannah): a toy sheet. Replaced by four screens (Customer, Lines, Deposit, Quote) over the office's own quote model; the last screen is the customer's own quote page and Send the quote. Round 2: the price book is long (the whole catalogue); it scrolls, with the zone count above it. Round 3: tax rows appear only when the settings collect tax.

## Schedule
Round 1: three growing pills. Round 2: one admin People button (a summary, a sheet with Me and Everyone, a checkbox list, search from 8), days with no visits left out, rows like Today's. Round 3: stories with 1, 3, 8 and 25 people; a tech gets no control.

## The one shell (My day, Visit, tab bar, More sheet, header), Dec 1 2026 evening
Round 1 (`shell-round1-bar-floats.jpg`): inside the office shell the bar sat in the middle of a short page, with dead space under it, because it was sticky. Header, bar and tab bar are the office's own and read as one app: logo, search and avatar on top, My day first in the bar, an orange pill for the lit tab. Fix: the pinned bar is fixed just above the shell's bar and the page gets room under its content. Round 2 (`shell-round2-bar-pinned.jpg`): the primary now sits directly on the tab bar at every page height; the Complete pill, the card and the radio rows match the office. Remaining: the More button's count reads 2 where its sheet shows three rows with counts (requests, quotes, invoices), which is the office's own rule. Round 3 (`shell-round3-my-day-and-more-sheet.jpg`): My day reads "2 of 5 done", the hero is the next visit (no gate row when the yard has no code, the access sentence alone), and More is the office sheet with counts. The Customers and Jobs lists are the office's own phone cards (`shell-customers-office-list.jpg`, `shell-jobs-office-list.jpg`). Open: the office Jobs list keeps its row of Status, Who, Billing and Job menus; folding them into one Filter sheet is the office grid's change, not the field's.
