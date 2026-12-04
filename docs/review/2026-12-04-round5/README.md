# Round 5, Dec 4 2026

Closing fixes on the Storybook prototypes. Story, fixture and display-component changes only (no schema, migration, API handler, database, `/terms` or marketing page). No screenshots were taken (the press pass is a script, text results only; the one visual claim below was read from the page text and the dialog that opened). Scripts: `scripts/audit/r5-press.mjs` (the press pass, no cap), `r5-screens.mjs` (the office screens it visits), `r5-menus.mjs` (every menu item), `r5-home.mjs` and `r5-needs-c.mjs` (the Needs action buttons). Raw results: `raw/`.

## 1. Needs action buttons (pressed, each seen to change)

| Screen | Control | Before | Now |
|---|---|---|---|
| Office Home | Mark complete (Nick's repair, late) | nothing | marks the visit complete on the one calendar, opens "How is this paid?" (the customer page's own dialog), the row leaves; toast "Marked complete" |
| Office Home | Open visit (Paul's text) | nothing | opens that visit's job page (the visit ids on Home now use the Schedule world's `job-` ids, so the record exists) |
| Office Home | Open customer (Christopher Bishop's card) | nothing | opens his customer page |
| Office Home | Retry (the pass task) | nothing | row leaves with the standard Undo toast, words "Retried." (**no existing words for a retry result; I used the verb the button already has, flag if you want other words**); Undo brings the row back |
| Office Home | Send card link (Dale's expiring card) | nothing | opens "Send the card link" confirmation, Send the link gives the toast the customer page uses |
| Office Home | Dismiss | worked only on request rows | works on every row (Undo toast) |
| Team app Needs action (Ryan) | Mark complete, Open visit, Open customer, Send card link | nothing | Mark complete marks the stop complete and turns to the stop's "How is this paid?" screen; Open visit opens the stop; Open customer opens the customer; Send card link opens the same confirmation. A tech sees no buttons (read-only list), unchanged |

Play tests: Walkthrough stories `Needs action, Mark complete / Open visit / Open customer / Retry / Send card link` and App stories `Needs action, Mark complete / Open visit / Open customer / Send card link` (all pass). The team list has no Retry row in its world; the handler exists and is the same as Home's.

## 2. Press pass (no cap; 1.5 s settle before enumerating, a "nothing" result is re-pressed from a fresh load after 2.5 s)

Pressed: A office walkthrough, laptop 1,940 controls over 27 screens (Home, Jobs, Schedule, Customers, Requests, Quotes, Invoices, Reports, customer pages for Andrea and Dale, request, quote, one-off job, Season Pass job, invoice, New job, New quote, Cmd+K typed, five Settings entries) plus 91 menu items (every row/column menu, the footers' More, customer and invoice More) = 2,031. C Ryan 375: 217. C tech 375: 188. B customer walkthrough phone: 323, desktop: 332 (all 15 steps and every zero state). Total 3,091 presses. Dead controls found and fixed: 2. Menu items that did nothing: 0.

| Screen | Control | What it did | Status |
|---|---|---|---|
| A Season Pass job | Change the pass | nothing (the footer button had no handler) | **Fixed, pressed and saw the dialog**: opens the pass's own "Change the pass" dialog (add July, change a timing preference, cancel a visit) |
| A Invoices list | Sent this month tile | looked like a button (hover, focus), did nothing (no filter answers "sent this month") | **Fixed**: now a plain tile, as a tile with nothing to filter on already was |
| A Schedule | Today | nothing when the calendar is already on today's week | Left, intended: it is the jump to today |
| A, B, C | Ryan the office / Desktop toggles, By job, As the list has it, All 7, Messages, Home, Schedule, Search, Week, Today, People/Services/Billing/Messages/API keys, account Home/Visits/Season Pass/Details links, Card, zone 8, deposit, Sign in | the control that is already selected or the page you are on | Excluded, as told: selected tab and current-page links. Checked by reading `aria-pressed` before the press |
| C Ryan and tech Home | the five map pins ("8 am", "2 11:30 am"...) | the page text does not change, so the script flagged them | Not dead: pressed each by hand, the pin takes the focus mark (`data-focus` moves f1 to f5) and the map eases to it |
| B zero states, Add photo | opens the file picker | Not dead (a file chooser opened) |
| B text step | the link in the text message ("trailheadirrigation.com/v/ab12") | flagged | Not dead: pressed by hand, the page changes to the visit page |
| B Book a visit | the service card | flagged | Not dead: pressed by hand from a fresh load, it opens (aria-pressed false to true); the flag came from pressing a card that an earlier press in the same run had already opened |
| B An address we do not serve | Continue | nothing new on screen | Left, by design: the page already shows the out-of-area message and Continue repeats it |
| B zero states | Back to the website (a link to `/`) | nothing: the prototype does not leave itself | **Left, could not be given a behaviour**: there is no page in the prototype to send it to and no new words are invented. Flag for a decision |

Not pressed: items inside a dialog that a press opened (Edit dialogs, the day calendar, the file picker) beyond the dialogs' own buttons already covered by the round 4 sweeps and the story play tests.

## 3. Reports, Revenue this month

The tile read $690 (invoices paid in November + Andrea's repair + the calendar week's paid visits); the customers' own Billing cards list $890 of payments dated in November 2026 (the missing $200 was Nora Quinn's Christmas lights). The figure, the tile and the chart's last point now equal the sum of the payments the customer pages list with a day in November 2026 (a refunded one is not revenue): **$890**. `monthPayments()` in `walk-reports.ts` is the one place; `src/lib/one-world.test.ts` asserts tile = sum of the payments = the chart's November point. "Paid so far" on the Reports screen is the Season Pass charges (a pass figure, not this month's revenue) and is unchanged.

Noted, not changed: Chris and Amy Dawson's blowouts show a payment dated Nov 7 on their customer pages while their visits on the calendar are today (Nov 12) and paid by Venmo; the month total is right either way, the days disagree.

## Tests

`npx tsc --noEmit`, `npm run check:design` and `npm run test:gate` (82) pass. `npm test`: 4,588 pass, 1 fails (`expirePendingPasses`, known). Story tests for the walkthrough, the field app, the invoices and job pages: 296 pass, 3 fail and are not from this round: `AtVisit > After mark done`, `FinishVisit > Edit property` and `Paid > Card on file` look for "Charge the card as agreed", which round 4 took off the team app's stops (round 4's note says so); they are in files this round did not touch and I did not run them on the base branch to confirm.
