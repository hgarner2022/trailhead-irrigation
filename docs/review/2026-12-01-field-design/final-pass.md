# Field app, the final visual pass (Dec 2 2026)

Every screen and state at 375 by 812 (Playwright, Storybook on its own port), looked at, fixed, shot again. The final images are in `final/` (one `.jpg` per line below; `768-*.jpg` are My day, the Visit and the Schedule at 768). The bar each screen was held to: would it pass as a polished native iPhone app (a shared left edge, one card radius and padding, label and value on one baseline, 48 pt targets, no orphaned text, no stray border or focus ring, nothing clipped), and is it the office's own component, word and state.

## Read this first: the navigation changed after the first pass (Dec 2 2026)

The per-screen table below was written for the first pass. Later the same day the navigation was decided (`docs/plans/2026-12-02-field-jtbd-research.md`) and built, and every image in `final/` was shot again with it:

- **ONE Schedule that opens on today** (the old My day is its today view), with a day strip (Today, the next six days, Week) under the title: `00-my-day-in-app-admin`, `00a-my-day-in-app-tech`, `90a-schedule-day-strip`, `90b-schedule-other-day`, `60-schedule-tech`, `61-schedule-admin`.
- **Inbox** (Needs action over the message threads, a count on the bar): `00b-inbox-from-needs-count`, `56a-inbox-admin`, `56f-inbox-tech`; the lists and threads alone are `56-*` and `57-*` (conversations, empty, loading, error, offline; thread, first text with the opt-out line, texts paused, offline).
- **The bar:** a tech has Schedule and Inbox (`90-bar-tech`); an admin has Schedule, Inbox, Search and More with "+" at the top (`91-more-admin`, `92a-search-place-admin`). Reports and Settings are in the app for nobody.
- An admin's Schedule has the people switch, one line per person and the day's money in one line; anyone with rows waiting has the Needs action count row.

Verdicts for the new screens: **pass** for the bar, the day strip (48px chips on the shared edge, the chosen one navy), the Inbox (one card, then the office's list) and the thread (quiet rows for the app's messages, navy bubbles for a person's, each with its kind, channel, day and delivery words, one pinned Send a message). **Notes:** (1) the day strip scrolls sideways and its last chips are off screen at 375 with no fade to say so; (2) standing alone (the `56-` and `57-` stories) a thread's back link says "Messages", inside the app "Inbox"; (3) a tech has no More, Search or "+" by the decided bar, so a tech cannot reach the notification settings or book a job from the bar (flows doc, "What the decided bar leaves open"); (4) the admin's Needs action count (9) is the fixture's every row; (5) the screens were looked at as contact sheets after the navigation change, not one by one as in the first pass.

## What changed in this pass (the fixes, once)

| Found | Fix |
|---|---|
| The visit page's Customer and Job rows floated outside a card, label and link on different lines (Hannah) | Folded into the header: the customer's name in the line under the street is the link to their page, then the service. The two rows are gone. The visit is its job's page, so nothing links to "Job". Chosen over a two-row card because a card with one tappable and one dead row reads worse than no card |
| "‹ Today" drew a focus box on load | Its ring shows only while the keyboard is steering (`useKeyboardFocus`) |
| Cards had three title-bar heights (a bar with "Add a line" or "Edit" was 20 px taller) | `SectionHeading`'s action no longer grows the bar: every card title bar is one height, office included |
| Checklist, Photos and the yard's facts sat outside cards with a second heading style | All are `SectionCard`s: What's included, Checklist, Photos, Messages, Notes and history, Property (Edit in the bar) |
| Gate card and checklist rows were inset 12 and 16 px, cards 20 | One inner edge, 20 px |
| The Season Pass line showed under a one-off blowout | The story is a one-off now (no line); a Season Pass visit says "Season Pass 2026" in its header, so the line has its reason |
| Record pages (job, customer, quote, invoice, request) sat 32 px in, lists 16 | Inside the shell on a phone `RecordPage` uses the shell's gutter: one 16 px edge on every screen |
| The prototype's "Flow 1. Schedule ... 6. Billed" strip and job-state chips inside the phone | Hidden in the field app (`jobStates={false}`) |
| Jobs had a row of Status, Who, Billing, Job menus plus Columns and Export | ONE search box and ONE Filter button and sheet on every phone grid; no Columns, no Export |
| Cards drew "—" for no money and "None" or "Today" under a pill that already said it | A part with nothing to say is left out; the pill's word is not repeated |
| Two create controls on lists ("+" and "New job") and none on detail pages | ONE "+" in the top bar on every screen; a page's own primary is not drawn beside it |
| More listed Reports and Settings for a tech; opened with a ring on its last row | Not listed for a tech; the sheet takes the focus itself, no ring, no outline |
| The "+" sheet and On my way sheet opened with a ring on the first row or the primary | `FieldSheet` takes the focus itself |
| A paid visit's bar said "Open job" (the page it is on), then a lone "···" | No primary; More is a full-width labelled button |
| "Close" after a payment was a small button at the left of the bar | Full width, like every pinned primary |
| "That page is not yours." was bare text | The office's `EmptyState` in a card |
| The People button on the Schedule was inset twice | On the shared edge |
| An Unscheduled row kept an empty time column | No column when there is no time |
| The pinned bar floated at 768 (no tab bar there) | Sticky at the foot of the page from 768 |
| A second, quiet "Pay later" for a customer with a card | Gone: the office's rule, only with no card, last in the list |

## Per screen

Verdict: **pass** (would sit beside a native app), **pass, note** (passes; one thing to know), **open** (a miss I did not fix, with why).

### My day
| Image | Verdict |
|---|---|
| `00-my-day-in-app-admin` | pass. Top bar (logo, +, search, account), title and date, progress, the next-visit card, the Today groups, pinned On my way over the tab bar. One edge, one radius. |
| `00b-my-day-needs-action` | pass. Needs action is the office's own card and rows under the day; a row opens its record in place. |
| `01-my-day` | pass (the walkthrough's phone after Mark done: the Undo toast over the visit). |
| `01b-my-day-scrolled` | pass, note. Standing alone (no shell) the screen draws its own "+"; inside the app the top bar has it. |
| `02-my-day-empty` | pass. "Nothing booked today." in one card. |
| `03-my-day-all-done` | pass. "Every visit is done." (NEW words, listed) over the done rows with their money words. |
| `04-my-day-late` | pass. "Late" beside the window in the warning ink; nothing else changes. |
| `05-my-day-on-my-way-sheet` | pass. The exact text in a quiet box, Send and start, Start without notifying, Cancel; no ring on open. |
| `06-my-day-after-payment` | pass. One green line for the payment, then the next visit. |

### Visit
| Image | Verdict |
|---|---|
| `10-visit-before`, `11-visit-before-full` | pass. "‹ Today", street, customer (link) and service, pill; way-in card; three equal buttons; cards in visit order with one bar height. |
| `12-visit-active` | pass, note. A Season Pass visit's line is long ("Christopher Bishop · Season Pass 2026 · Fall blowout") so the pill wraps under it; it stays on the left edge. |
| `13-visit-must-be-home`, `14-visit-note` | pass. No gate code: the access sentence alone in the way-in card. Ryan's note reads in Notes and history with its orange rule. |
| `15-visit-done-unpaid` | pass (the Undo toast is over the header in this story). |
| `16-visit-paid` | pass. "Paid, Venmo" pill, "This job is paid in full, so its lines cannot change." (the office's words), More full width. |
| `17-visit-more-menu` | pass. Move, Not done, Edit, On my way, Cancel visit in red, 44 px rows. |
| `18-visit-edit-price`, `19-visit-edit-property` | pass. The office's line editor and the office's Property fields in a dialog. |

### Collect
| Image | Verdict |
|---|---|
| `20-collect-card` | pass. Amount, what it is for, the card chosen and saying its effect once, Check, Venmo, Cash; one pinned button "Charge $95". No Pay later (there is a card). |
| `21-collect-no-card` | pass. Check, Venmo, Cash, Send an invoice, Pay later last (the office's order). |
| `22-collect-partial`, `23-collect-check` | pass, note. "Check number" and "Amount received" sit side by side; at 375 the "Optional." hint is just above the bar and scrolls into view. |
| `24-collect-card-failed` | pass. "The card didn't go through. Pick another way." in red under the fields; the card is not offered again. |
| `25-collect-paid` | pass. "Paid, card", who got the receipt, the next visit, Close full width. |
| `26-collect-offline` | pass. "No signal." banner; Charge is off up front and the line under the choices says "No signal."; a check can still be recorded. |
| `27-collect-in-app` | pass. The same block inside the shell, the bar over the tab bar. |

### Not done, Pick a new day, Move
| Image | Verdict |
|---|---|
| `30-not-done` | pass, note. The office's dialog: its title and its field are both "Why" (the office's own; flagged Dec 1). |
| `31-pick-a-new-day`, `33-move` | pass. The one calendar, times as chips, Move and text the customer with its caret. |
| `32-later-unscheduled` | pass. The visit is off My day; Schedule leads with Unscheduled and the pill "Not done, Could not get in". |

### Create, Book a job
| Image | Verdict |
|---|---|
| `40-create-sheet` | pass. Three rows, no ring on open. |
| `41-book-existing` to `46-book-quote-first` | pass, note. The office's New job at phone size, unchanged in this pass: its buttons ("Add job", "New quote") are the office sheet's own left-aligned pair, not a full-width pinned primary. Left as the office has it; making the office sheet's footer full width on a phone is the office sheet's change. |

### Quote
| Image | Verdict |
|---|---|
| `50-quote-new`, `51-quote-draft` | pass. Now on the 16 px edge; crumb, number, pill, tiles, the editor, pinned Send a quote. |
| `52-quote-send-dialog` | pass. Send by, the exact words, Send the quote. |
| `53-quote-sent`, `54-quote-approved` | pass. |
| `55-quotes-list` | pass, note. The Quotes list keeps its tabs (All, Draft, Sent...) and has no Filter button: its filters ARE the tabs, as on the office door. |

### Schedule
| Image | Verdict |
|---|---|
| `60-schedule-tech` | pass. Days with visits only, the Today rows, no people control. |
| `61-schedule-admin`, `62-schedule-people-menu` | pass. One People button on the shared edge; the sheet has Me, Everyone, search and a checkbox list. |
| `63-schedule-nothing` | pass, note. "No visits yet." is one plain line (the office's words); it is not in a card. |
| note | The field's Schedule is one list of days (the office's Day, Week and Month calendar stays on the office door: matrix S2, open). |

### Lists and pages (the office's own)
| Image | Verdict |
|---|---|
| `70-customers-tech`, `73-filter-sheet` | pass. Search and one Filter button with its count; the sheet's groups are 48 px checkbox rows, Clear and Done. |
| `71-customer-page` | pass, note. A tech's own customer. The fixture says Season Pass "None" in the tile while the job is "Season Pass 2026": the walkthrough's customer builder does not read the pass yet (fixture, not design). |
| `72-customer-page-admin` | pass. The record's own footer keeps "New job" (the office's record action), beside the top bar's "+". |
| `80-jobs-admin`, `81-job-page`, `82-jobs-tech-filter` | pass. No prototype strip. A tech's job row opens the visit. |
| `83-invoice`, `84-request`, `85-quote-page`, `88-invoices-list`, `89-requests-list` | pass. One edge, one Filter. |
| (removed) | Reports and Settings are not in the app; `86-` and `87-` are gone. |

### More, search, states, push
| Image | Verdict |
|---|---|
| `90-bar-tech` | pass. Two places, the account button at the top right. |
| `91-more-admin` | pass. Customers, Requests, Quotes, Jobs, Invoices, Notifications, then Hannah and Sign out. |
| `92-search-tech`, `93-search-tech-none`, `94-search-admin` | pass. A tech finds their own; New customer is always the last row. |
| `95-offline` | pass. "No signal. 2 waiting to send." |
| `96-error`, `97-loading` | pass, note. The error's two sentences are NEW words (listed). |
| `98-push-lock-admin`, `98b-push-lock-tech` | pass. Each card: Trailhead, the time, the alert's name, its sentence; a muted bell on a silent one; the Needs action list under them. |
| `99-push-settings`, `99c-push-settings-admin` | pass. One 48 px row per kind. |
| `99b-push-ask` | pass. One card on My day: the sentence (NEW), Not now, Allow. |

### 768
| Image | Verdict |
|---|---|
| `768-my-day`, `768-visit-app`, `768-schedule` | pass. The office rail in place of the tab bar (no Reports or Settings for a tech), the pinned bar sticky at the foot, the visit's footer as buttons (Mark done, Move, Not done, More). |
| note | From 768 there is no More sheet, so Notifications has no entry there yet (the rail is the office's list of pages). Open. |

## Still open after this pass

1. The office New job sheet's footer on a phone (left-aligned "Add job" and "New quote").
2. Notifications has no entry from 768 up.
3. The customer fixture's Season Pass tile for a stop's customer.
4. The matrix's 19 open rows (`docs/plans/2026-12-01-field-parity-matrix.md`, section 7).
