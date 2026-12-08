# The field app: heuristic review of the prototype

Date: Dec 2 2026. Status: review only, no code changed. Rules are the numbered ones in `docs/plans/2026-12-02-field-ux-best-practices.md` (N navigation, A next action, L lists, D detail, F forms, S sheets and undo, E feedback and offline, M messages, P notifications, T type and targets, H haptics, X accessibility, G on the move). Screenshots are in `docs/review/2026-12-02-field-ux-review/`.

**What was reviewed.** Storybook on `origin/field-design-2` as it stood on Dec 2 (commit `8cd701fa`), at 375 by 812, driven by a script that pressed the real buttons, saved a screenshot of every step and measured every control's size and position. The walk was `admin-walkthrough-who-are-you--ryan-field` with the walkthrough's own picker panel hidden so the phone screen is what a person would hold; the rest are the `admin-tech-view-*` stories.

**What is mid-change.** These screens still show the old navigation (My day, Schedule, Customers, Jobs, More). The decided structure is ONE Schedule that opens on today plus an Inbox; a tech has those two; Ryan also has Search, More and "+", and a people switch on his Schedule. Navigation problems that the decided structure already fixes are listed once (problem 13) and not scored again. The storyboard at the end is written for the decided structure.

**Not judged.** Haptics, real keyboards, Dynamic Type at large sizes, VoiceOver, dark mode and real offline behaviour cannot be seen in Storybook. Mobbin's Rover and TaskRabbit provider screens could not be opened (the Browser pane is not signed in). Book a job and Send a quote were read as their stories, state by state, not pressed end to end.

Severity is Nielsen's scale: 0 not a problem, 1 cosmetic, 2 minor, 3 major (fix before people use it), 4 catastrophe (fix before release). Effort: S under a day, M a few days, L a week or more.

## The numbers

| Flow | Now | Recommended |
|---|---|---|
| Hot path, one stop, card on file: open, On my way, done, paid, at the next stop | **7 presses**, 1 sheet, 1 dialog, 1 screen change that the person makes by hand | **4 presses**, no sheet, no dialog |
| Hot path, check or cash | 8 presses (7 plus choosing the method) | 5 |
| A day of 20 stops | 140 presses, 40 interruptions | 80 presses, none |
| Not done, pick a new day | 7 presses (More, Not done, open the list, a reason, Pick a new day, a day, Move and text) | 4 (Not done, a reason, a day, Move and text) |
| Find a customer and call | At least 4, and the first result for "marcus" was his invoice, not him | 2 (Search, Call on the result row) |
| Reading to finish a stop | About 180 words on the visit page before the yard facts; the yard facts start 1,250 px down a 2,003 px page | Yard facts in the first screen; price and history folded |
| Screen left for content on the stop | 567 of 812 px (header 56, action bar 74, tab bar 57, plus their borders) | About 640 (no logo header on a stop) |
| Thumb reach of the primary | Good: full width, 48 px tall, at y 693 of 812 | Same place, 56 px tall |

The seven presses now: On my way, Send and start, Open visit, Mark done, Mark done again in the dialog, Charge $95, Close.

## Top 15 problems

| # | Problem | Screenshot | Rule broken | Sev | Fix, in one sentence | Effort |
|---|---|---|---|---|---|---|
| 1 | With no signal, On my way shows the chip "On my way sent" and the banner still says "2 waiting to send": the app says the customer was told when nothing left the phone. | `o-03-send.png` | E3, E1 | 4 | The chip reads "On my way, waiting to send" with a clock, the banner's count goes to 3, and it turns to "sent 10:42" only when the text has gone. | M |
| 2 | Mark done asks "Mark done?" in a dialog with a date picker, then shows an Undo anyway: two guards on the most common action of the day. | `h-07-mark-done.png`, `h-08-collect.png` | S1, A4 | 3 | Mark done acts at once with Undo; "Done on another day" moves to the More menu for the rare backdated visit. | S |
| 3 | After On my way, the big button becomes "Open visit": a press that only navigates, at every stop. | `h-03-send-and-start.png` | A4, N6 | 3 | Sending On my way opens the stop screen itself, with Mark done as its primary. | S |
| 4 | The Paid screen contradicts itself: "How is this paid?" and "$95, Fall blowout, unpaid" stay on screen above "Paid, card"; it says "Receipt emailed" after the choice promised "a receipt by text"; and "Marked done. Undo" is still offered after the card was charged. | `h-11-paid.png` | E1, E2, S7 | 3 | Replace the question and the unpaid card with one success block ("$95 paid, Visa 4242, receipt texted to Christopher") and drop the done-Undo once a payment exists. | S |
| 5 | The Paid screen's only button is a small "Close" at the left; "Next visit, 153 Weld County Rd 5" is plain text that cannot be pressed. | `h-11-paid.png` | A1, A3, A4 | 3 | The primary is full width and reads "Next: 153 Weld County Rd 5"; Close becomes a quiet text button. | S |
| 6 | The Undo message sits at the top of the screen, over the Back button and the title, and over the title of the next dialog ("Move" is hidden behind "Marked not done."); it stays there through the following screens. | `h-08-collect.png`, `n-06-pick-day.png`, `h-11-paid.png` | S7, T7, X3 | 3 | Put it at the bottom above the action bar, never over a title, and remove it when its action can no longer be undone. | S |
| 7 | On the stop screen the yard's facts (controller, backflow, zones) are 1,250 px down, under the price, the checklist and the photos; nothing says what was done last time. Customer and Job, two links, take 104 px of the first screen. | `h-05b-visit-full.png`, `h-05-open-visit.png` | D1, D2 | 3 | Order the stop: street and window, way in, contact row, "This yard" (zones, controller, backflow, last visit in one line), checklist, photos, then price and history folded. | M |
| 8 | Not done is hidden in the three-dot menu; its reason is an empty native drop-down; "Pick a new day" is greyed with no word why. | `n-03-more-menu.png`, `n-04-not-done.png` | A8, F1, A6 | 3 | "Not done" is a visible secondary beside Mark done, and its sheet is five reason rows that each go straight on. | M |
| 9 | The Move calendar opens on today, the day that just failed ("Moves the fall blowout to Thu, Nov 12"), with the primary greyed; day cells are 42 px; the time chips run under the pinned buttons; no day is marked as open or soonest. | `n-06-pick-day.png` | F2, F11, T4, A6 | 3 | Open on the soonest open day already chosen (the office calendar's "Soonest" dot), 48 px cells, times in a part that scrolls clear of the buttons. | M |
| 10 | There is no conversation. Text on the stop opens a one-way "Send a message" dialog with no sight of what the customer wrote; the Inbox sits under More and mixes "Nick replied" with "Paid, card"; the walkthrough's Messages step is the template catalogue. | `t-03-text-sheet.png`, `s-inbox.png`, `s-messages-step.png` | M1, M2, M3, M4 | 3 | Build the thread screen (customer header with Call and the stop, bubbles including system texts, reply box at the bottom) and make it what Text and an Inbox reply row open. | L |
| 11 | Search for "marcus" returns one result, invoice INV-2026-0042, not the customer Marcus Bell; a result cannot be called from the row; the search box drops down at the top of the screen. | `q-03-typed.png` | N7, A2, JTBD job 4 | 3 | People first in results, each with a Call button on the row, then their open stop, then documents. (The missing customer may be the walkthrough's data; the order and the Call button are design.) | M |
| 12 | Type is small for a yard: body and the primary button's label are 14 px, the quiet line on every row and under every title is 13 px, tab labels and state pills 12 px. Apple's default body is 17 pt. Contrast passes by calculation (grey 4.8:1 on cream, white on the orange button 5.0:1); size is the failure. | all; measured from `admin-tech-view-my-day--next-stop` | T1, T6 | 3 | Field screens take a larger step of the same type roles: body 17, quiet line 15, button label 17 semibold, pills 13. | M |
| 13 | The Schedule does not open on today (the first row is tomorrow), has no day strip or Today button, shows no person on a row in "Everyone", no line per tech, no "late" state and no Unscheduled list with Place; My day and Schedule are two lists of the same visits. | `s-schedule-ryan.png`, `s-schedule-tech.png`, `c-02-schedule.png` | N6, L7, L4, N2 | 3 | Already decided: one Schedule, today first, day strip, people switch with one line per tech; build it as the storyboard below describes. Mid-change. | L |
| 14 | The office door pages are desktop pages stacked: a customer is 3,011 px, a job 3,129, an invoice 2,281, the Customers list 3,116 with Columns, Show archived and filter chips 34 to 36 px tall. A customer's page has no Call or Text in its first screen; its primary is New job. | `s-customer-page.png`, `s-customers.png`, `s-job-page.png`, `s-invoice-page.png` | D1, D3, T4, JTBD job 4 | 3 | On a phone a customer's first screen is name, Call, Text, Directions, the next visit and what is unpaid; the list loses Columns and archived to More. | M |
| 15 | Pressed-together small targets where a slip costs something: "Edit" (23 by 44) beside "Cancel" (39 by 44) on a quote line; the More dots (46 by 48) 8 px from Charge and Mark done; the split-button carets (41 by 44) joined to "Pick a new day" and "Move and text the customer". | `s-quote-draft.png`, `h-05-open-visit.png`, `n-04-not-done.png` | T5, T4 | 2 | A line opens its own edit sheet (no inline Cancel), More moves to the header, and a split button becomes a primary with a quiet second button under it. | M |

## The full list

Problems 1 to 15 above, then:

| # | Problem | Screenshot | Rule | Sev | Fix | Effort |
|---|---|---|---|---|---|---|
| 16 | Three fixed bars take 245 px of 812 on the stop: a header with the logo, search and account (56), the action bar (74), the tab bar (57). The logo does nothing in the field. | `h-05-open-visit.png` | D6, N4 | 2 | On a stop the header is Back, the street as title and More; no logo row. | S |
| 17 | The On my way sheet says "mark the job Active", system words; the second choice "Start without notifying" is a full-size button used rarely. | `h-02-on-my-way.png` | NN/g heuristic 2, A8 | 2 | Send at once with Undo (storyboard); "Start without texting" lives in More. If the sheet stays, it says "Text Christopher you are coming". | S |
| 18 | Text is a link to the phone's Messages on the Today card and a button that opens the in-app dialog on the stop screen. Same word, two behaviours. | `h-01-start.png`, `t-03-text-sheet.png` | D3, D5 | 2 | One behaviour everywhere: open the thread. | S |
| 19 | Today's rows carry a green or orange bar with no legend; it is the area colour, but in a list of stops it reads as status. | `h-01-start.png`, `s-offline.png` | L4 | 2 | Drop the bar on the phone or replace it with the town's name (already in the row); use the edge for state only, with a word. | S |
| 20 | The Inbox marks unread with an orange dot only, and "Paid, card" has the same weight as "Nick Larson replied". | `s-inbox.png` | L4, M4 | 2 | Two groups, "Waiting on you" and "Earlier today"; unread is bold plus the dot. | S |
| 21 | Disabled primaries are pale orange with white text and no reason: Send the text, Pick a new day, Move and text the customer. | `t-03-text-sheet.png`, `n-04-not-done.png`, `n-06-pick-day.png` | A6 | 2 | Keep the button readable and put the missing thing in a line above it ("Choose a reason"). | S |
| 22 | Collect, no card: choosing Check puts its fields (Check number, Amount received) under all five rows, away from the chosen row; "Pay later" and "Send an invoice" are radio rows of the same weight as real payments. | `s-collect-no-card.png` | F11, A1 | 2 | The chosen row opens its own fields under itself; Send an invoice and Pay later are the quiet buttons under the primary. | S |
| 23 | Collect, card on file: the service description is repeated in the amount card, pushing Cash and Send an invoice below the action bar. | `h-08-collect.png` | F10 | 2 | The amount card is the amount and one line; every way to pay fits above the bar. | S |
| 24 | Book a job: the primary is a small "Add job" at the left beside "New quote"; it does not say the customer will be texted; the service is a native drop-down followed by a 35-word description; three sort tabs (Recommended, Soonest, Least driving) sit over the day. | `s-book-existing.png`, `s-book-new.png` | A1, A3, F1, F6 | 2 | Full-width "Book and text Andrea"; services as rows with the price; one recommended day chosen with "Other days" behind a press. | M |
| 25 | A quote opens as a record page: the title is "Q-2026-0009", four tiles (Created, For, Where, Contact) come before the lines, the total is under the action bar, and the steps "1 Price 2 Send 3 They approve" look like text. After sending, the primary is "Send a quote reminder" and approving by hand is in More. | `s-quote-draft.png`, `s-quote-sent.png`, `s-quote-approve.png` | D1, A1, D2 | 2 | In the field a quote's first screen is the customer, the lines and the total with "Send to Andrea, $145" pinned; once sent, the primary at the customer's door is "Mark approved". | M |
| 26 | Customers list cards: an unlabelled "$145", "None", "Mon, May 3"; the name is an orange link although the whole card should open. | `s-customers.png` | L1, L2 | 2 | Card is name, street, and one worded line ("$145 unpaid", "Next visit Mon, May 3"); the whole card is the button. | S |
| 27 | The stop shows the price ("Fall blowout $95") and the long service description before anything about the yard. A tech does not need the price to do the work; Ryan needs it at Collect. | `h-05-open-visit.png` | D1 | 2 | "What's included" folds to one line ("Fall blowout, 8 zones") above the checklist. | S |
| 28 | The account button shows "HG" while the walk says you are Ryan, and the header is the office's. | `h-01-start.png` | E1 | 1 | Walkthrough data; make the avatar the person walked. | S |
| 29 | The create "+" (48 by 48) is at the top right, far from the thumb. | `h-01-start.png` | A2 | 1 | Acceptable for a rare action and correct by Apple's tab bar rule (N1); leave. | none |
| 30 | The progress line "1 of 5 done" is 13 px grey at the far right. For Ryan it is the fact he looks for. | `h-01-start.png` | T1 | 1 | Put it in the title line: "Today, 1 of 5 done". | S |
| 31 | A job page's checklist row has 32 by 44 icon buttons (add a note, add a photo) and a 20 px box. | `s-job-page.png` | T4 | 2 | Use the field's own checklist row (48 px, whole row presses). | S |

### What already works (keep it)

- The primary is one full-width button pinned at the bottom on Today, the stop and Collect, and its label changes with the job's state (A1, A2). Collect's "Charge $95" and "Record $145 paid" are exactly right (A3).
- The next-stop card is glanceable: street in the biggest type, the window, the gate code large with Copy, the way-in note, Directions, Call, Text at 98 by 48 (G1, D4).
- The On my way sheet shows the exact text the customer will get.
- Collect preselects the card on file and says what will happen in a sentence (S2 done well: this is the confirmation worth having).
- The approve-by-hand dialog names its outcome ("Mark approved and tell Andrea") and says what it creates.
- New customer: one column, labels, the email slip suggestion ("Did you mean maya@gmail.com?"), an access note (F3, F5).
- Loading is skeleton rows; the offline banner is plain words with a count; the empty states have words (L5, L6).
- Every measured control on the Today, stop, Collect, Inbox and Schedule screens is at least 44 px in both directions, except the ones listed in 15 and 31. (Collect's radio dots are 16 px; the whole row is assumed to press, which was not checked.)
- Undo exists for Mark done and Not done. The fault is where it sits and how long it stays, not that it is there.

## Ryan's day and a tech's day

Two people use this phone app. The prototype gives both the same Today, with Ryan's own visits only ("Ryan, your own visits"); his view of everyone is the Schedule tab's People switch, which today is a flat list with no person on a row.

### Where each should land

| | Tech | Ryan |
|---|---|---|
| Tabs | Schedule, Inbox | Schedule, Inbox, Search, More; "+" in the header |
| Lands on | Schedule, today, his next stop on top | The same screen, set to **Me**: his own next stop on top |
| Above the next stop | Nothing | One team strip, one line per person: "Tech Two, 9 of 22 done, 1 late". Pressing a line switches the Schedule to that person |
| Inbox holds | Changes to his day, notes from Ryan, replies from customers on his own stops | Everything that needs him: customer texts, new requests, a failed payment, a tech's Not done, a stop past its window. Badge counts only what waits on him |
| Not on the phone | Reports, Settings, other people's stops | Reports, Settings |

One design cannot serve both in three places, and each has an answer that keeps one skeleton (N8):

1. **The home screen.** A tech needs only his list. Ryan needs "my next stop" and "is the team on track" in the same glance. Answer: the same Schedule; Ryan's has the team strip above his next stop, collapsed to one line per person. A tech's has no strip. Ryan's "needs me" list is not his home (the JTBD research says owner-operators batch office work between stops); it is the Inbox badge.
2. **The Inbox.** For a tech it is short and mostly news. For Ryan it is his work queue and must be sorted by who is waiting. Answer: the same screen, two groups ("Waiting on you", "Earlier"), and Ryan's rows name the person or stop they belong to.
3. **A stop that is not yours.** A tech never sees one. Ryan must see whose it is at once and act on it without it looking like his own. Answer: the same stop screen with one line under the title, "Tech Two's stop", and the same buttons.

### How each flow serves each of them now

| Flow | Tech | Ryan |
|---|---|---|
| 1. Hot path | Works, at 7 presses a stop. Problems 1 to 7 | The same for his own stops. He cannot see the team from here |
| 2. Not done, new day | Works at 7 presses once found in More | Same. For a tech's stop he gets there through Schedule, Everyone, the row, which does not say whose it is |
| 3. A customer texts | No thread; he would answer from his own phone number, outside the system | The center of his day and the weakest part: Inbox under More, no thread, no reply in context (problem 10) |
| 4. Book a job | Decided: not a tech's job on the phone (no "+") | Works; long for a doorstep (problem 24) |
| 5. Quote, approve by hand | Decided: Ryan's | Works; reads like the office page (problem 25) |
| 6. Find a customer, call | A tech calls from the stop: 1 press, good | Search is his tool and it returned the invoice first, with no Call on the row (problem 11) |
| 7. Tomorrow and the gate code; Unscheduled, Place | Tomorrow's stop is a row in Schedule; pressing it should give the gate code on the stop screen in 2 presses (the row was seen, not pressed) | No Unscheduled list and no Place on the phone Schedule; he cannot see which days have room (JTBD job 5) |
| 8. Offline | Reads work; the app claims a text was sent (problem 1). Photo with no signal could not be exercised in Storybook | Same, and worse for him: he trusts "sent" for the whole team |
| 9. Office pages | Decided: not a tech's | Usable, long, and Call is not at the top (problem 14) |

### What Ryan must be able to do about another person's stop, from his phone

| He needs to | Now | Recommended |
|---|---|---|
| See it, and whose it is | Schedule, People: Everyone, find the row by street. The row does not name the person; nothing marks a late stop | Team strip line "Tech Two, 1 late", press, that person's day with the late stop on top and the word Late. 2 presses |
| Message that customer | Open the stop, Text, a one-way dialog | Open the stop, Text, the thread. The text goes from the business number as it does now |
| Move or reassign it | Open the stop, More, Move, the calendar (no person choice in the part of the phone's Move dialog that was seen) | Open the stop, More, "Move or reassign": person row first (Tech Two, Me, each person), then the day. Reassign to Me is one press and the stop appears in his own day |
| Mark it done or not done | Open the stop: the same Mark done as his own. Works | Same, and the stop's history says "Marked done by Ryan" |
| Collect | Same Collect screen. Works | Same |
| Know a tech hit a problem | Nothing tells him | A tech's Not done lands in Ryan's Inbox under "Waiting on you" with the reason and the stop |

## Redesign: the hot path, step by step, for the decided structure

Written for one Schedule that opens on today, plus Inbox. Every screen here uses the existing blocks (the next-stop card, the pinned action bar, Collect's rows); what changes is the order, what the buttons do, and what is asked.

**Before: 7 presses.** On my way, Send and start, Open visit, Mark done, Mark done (dialog), Charge $95, Close.
**After: 4 presses.** On my way, Mark done, Charge $95, Next.

| Step | What is on screen | The one action | What changed from today |
|---|---|---|---|
| 0. Unlock | **Schedule**, today. Title "Today, 1 of 5 done". Ryan only: the team strip, one line per person. Then the next-stop card: window, street in the largest type, "Christopher Bishop, fall blowout, 8 zones", the gate code with Copy, the way-in line, Directions, Call, Text. Under it, "Ahead" (3 rows), then "Done" (folded). Day strip under the title with Today lit. Tabs: Schedule, Inbox (tech); plus Search, More (Ryan) | **On my way** (pinned, full width) | One place in place of My day and Schedule. No logo header. Progress in the title. Rows have no colour bar |
| 1. On my way | No sheet. The text goes at once. The button area shows, for 10 seconds, "Texted Christopher: Ryan is on the way. Undo" at the bottom above the bar. The app is now on the **stop screen** for 206 Coal Creek Dr. With no signal the line reads "Will text Christopher when there is signal" and the stop's chip says "On my way, waiting to send" | (drive; **Directions** is on the stop screen, one press, opens Maps) | Two presses gone: the confirm sheet and "Open visit". "Start without texting" is in More. Undo inside the 10 seconds stops the text, as the office Schedule's "Texting Andrea in 52 s. Undo" already does |
| 2. The stop | Header: Back to Today, the street, More. First screen, no scroll: the window and a chip ("On my way sent 10:42"); the gate code and way-in line; Directions, Call, Text; **This yard**: "8 zones. Controller: garage, left of the door. Backflow: south side, by the hose bib." and "Last visit: the date, the service, who, and the newest note."; then the checklist (4 rows, 48 px each). Below the fold: photos with Add photo, a note box, then "What's included, $95" and history, folded | **Mark done** (pinned). Beside it a quiet **Not done** | Yard facts and last visit moved from 1,250 px down to the first screen. Price and history folded. Not done is visible. Customer and Job links move into More. (The words of "This yard" and "Last visit" are placeholders for Hannah; the facts are the property's existing fields and the newest note) |
| 3. Mark done | No dialog. The stop's chip turns to "Done 11:20" with a success haptic; "Marked done. Undo" shows at the bottom. The same screen slides to **How is this paid?**: "$95" large, one line "Fall blowout"; the card on file chosen ("Charge the card as agreed. Visa ending 4242. Christopher gets a receipt by text."); Check, Venmo, Cash as rows, all above the bar. Quiet buttons under the primary: Send an invoice, Pay later (only when there is no card). With no signal the card row says "Needs signal" and Check, Cash and "Charge when there is signal" are offered | **Charge $95** (pinned) | One press gone (the dialog). "Done on another day" is in More for a backdated visit. Unticked checklist rows do not block; they show as "2 of 4" in history. The Undo sits at the bottom |
| 4. Paid | The Undo for done has gone (a payment exists). One block: a tick, "$95 paid", "Visa ending 4242. Receipt texted to Christopher." Under it the next stop as a small card: "Next: 153 Weld County Rd 5, repair, any time, Broomfield" | **Next: 153 Weld County Rd 5** (pinned, full width). Quiet: "Back to today" | The contradiction is gone (no "unpaid" under "Paid"). The receipt line matches what was promised. The primary names the next stop in place of "Close" |
| 5. Next stop | The stop screen for 153 Weld County Rd 5, with **On my way** pinned. After the last stop: "Every visit is done." and, for Ryan, the team strip | **On my way** | Same as today's behaviour after Close, without the extra press |

**Check or cash (5 presses):** On my way, Mark done, the Check row (its "Check number, optional" box opens under the row, number pad), Record $95 paid, Next.

**Not done (4 presses):** Not done; a reason row (the office's existing reasons, such as Could not get in, No water on, Customer asked to wait, as rows to press in place of the drop-down); the calendar opens with the soonest open day already chosen and its times under it; **Move and text Christopher**. "Later, no day yet" is the quiet button. Ryan gets an Inbox row; a tech's own day closes the gap and shows the next stop.

**A customer texts (Inbox thread):** the notification "Nick Larson: Can you come after 3?" opens the thread. Header: Nick Larson, Call, and "Today, any time, 153 Weld County Rd 5" (press to open the stop). Bubbles: the day-before text, On my way if sent, his reply. Reply box at the bottom with two suggestions above it. Send. 2 presses plus the words. From a stop, Text opens the same thread.

**Book a job (Ryan, from "+"):** one screen. Customer (search by name, street or phone; the one on the current stop offered first), service rows with prices, zones from the property, the recommended day already chosen with "Other days" behind a press, pinned **Book and text Andrea**. An existing customer on a recommended day is 4 presses: "+", Book a job, the service, Book.

**Quote (Ryan):** customer, lines from the price book as rows, the total always visible above the pinned **Send to Andrea, $145**. At the door after sending, the quote's primary is **Mark approved**, which keeps today's well-worded dialog because it creates a job.

## Open questions for Hannah

1. On my way with no confirm sheet and a 10-second Undo, as the office Schedule already does for a placed job: yes, or keep the sheet?
2. Mark done with no dialog (the date moves to More): yes?
3. The words for the two new lines on the stop, "This yard" and "Last visit": hers to write.
4. May Ryan reassign a stop to himself from the phone in one press?
5. Field type one step larger than the office phone (body 17): the Dec 1 decision was "one system, the field only adds 48 pt hit areas". This asks to add type size to that exception.
