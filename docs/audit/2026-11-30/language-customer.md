# Customer-facing language audit (booking, checkout, pay, quote, account, texts, emails)

Repo: `.../.claude/worktrees/review-view`. Contract: `docs/UX_WRITING.md`, CLAUDE.md. Paths below are relative to `src/` unless stated. "PROPOSAL" marks words I suggest; Hannah decides.

## 1. Glossary: canonical word, variants found, winner

| Concept | Canonical (why) | Variants found (file:line) |
|---|---|---|
| Season Pass bought | **reserved** (UX_WRITING glossary: "pass is bought and the season is held") | `reserved`: checkout-state.ts:33 "Your season is reserved", purchase-confirmation.ts "is reserved", pass-page-model.ts:105, renewal email "Reserve". **`set up`**: booking-booked.tsx:101 "Your Season Pass is set up.", booking-form-model.ts:47 "Set up my Season Pass", booked status "Set up". **`booked`**: visit pill words.ts:79 "Booked". |
| One-off visit has a day | **set / moved** (glossary; emails use "set for", "moved") | Pill "Booked" (words.ts:79), "Your X is booked." (booking-booked.tsx:152, booking-and-staff.ts), heading "Your X has a day" (date-messages.ts), "You're set for" (RescheduleSheet.tsx:80), "Confirm and book" (booking-form-model.ts:46). Glossary bans "scheduled (customer side)" but never says "booked". Doc gap: glossary must pick "booked" or "set". |
| Change a day | **Pick another day** (texts, emails, sheet title) | Button "Reschedule" (RescheduleSheet.tsx, NextVisitCard), "Change this visit" (visit-block.ts:9), "Pick a new day" (RescheduleSheet.tsx:54), "Need a different day?" (visit-block.ts), "Moved to" (RescheduleSheet.tsx:80). Glossary lists "rescheduled" as a do-not-say. |
| Cancel a visit | **Cancel / Canceled** (words.ts pill: skipped also reads "Canceled") | Pass tab uses **"Skip a visit"**, "Skip which visit?", "Skip it", "Lawn blowout skipped." (PassActions.tsx:116-161); visit page uses "Cancel visit". Same action, two verbs (UX_WRITING rule 2). |
| Timing for a day-less visit | **Preference** (Hannah: "Preference not Preferred") | "Preference:" statement (preference-words.ts, pass-page-model.ts:16, booking-pass-model.ts:30); card tag "Preference" (PassCard.tsx:73); account tab "Preferences" (DetailsScreen.tsx:66); label sentinel **"Preferred"** (pass-page-model.ts:48, PassVisitRows.tsx:57, not drawn, internal); aria text "blowout preferred mid October" (PassCard.tsx comment). |
| The three choices | **Early season / Our recommended / Late season** (glossary, Hannah Nov 22) | Legacy parallel names **"Earlier / Recommended / Later"** (TimingChoice.tsx:16) and "Early / Mid / Late" (SHORT_NAMES); both are listed as do-not-say. Still reachable via PreferenceDialog (PassActions.tsx:185, default `include`). |
| Visit timing words | **Day** and exact **time** (booking form and texts now give an exact start) | Glossary still defines **window** ("8 to 10") and bans "arrival time"; UX_WRITING rule 9 example "8 to 10 am"; code says "at 8:00 am" (editable.ts:55-60), `windowTold`/`window` fields hold a single time (words.ts:117). Glossary is stale. |
| Where customers manage things | **Trailhead account** (`ACCOUNT_NAME`, format.ts:4) | "your pass page" (checkout-done.tsx:66; checkout-days-step.tsx:51 "Change it later from your pass page."; checkout-renewal.tsx:35 sr-only). Glossary bans "pass page". "See your account" (visits/[visitId]/page.tsx:86) and "See it in your account" (format.ts SEE_JOB) drop "Trailhead". Tab title default "Your Season Pass" on every account page (account/layout.tsx:7). |
| Book CTA | **Book Online** (CLAUDE.md "Book Online everywhere") | "Book a visit" (PassPageScreen.tsx:81, cancelledEmail button account-messages.ts); lowercase "book online" in cancelled email body; "Book online" in tab title (BookingForm.tsx:118). |
| Card | **card** / "card on file" | "Update card" (pass page, DetailsScreen.tsx:105) vs "Update your card" (email) vs "Add a card" vs "Add your card" vs "Add a new card"; "Save card" vs "Save card and reserve"; "Visa ending 4242" (hardcoded brand) vs "card ending 4242" vs "Card ending 8888 on file" vs "No card" / "No card on file yet" / "No card on file."; Stripe label "payment method" (Stripe's own, acceptable). |
| Charge timing | **"after each visit"** | "Charged after each visit." (pass-words.ts), "Your card is charged and we email your receipt." (booking-booked.tsx:110), "You pay for each visit after it's done." (PASS_LINES), "We charge $145 after..." (format.ts moneyLine), "$145, charged after the visit" (words.ts:50), "$145, paid after the visit". Charge/pay, active/passive mixed. |
| Invoice | **Invoice** (Hannah) | Consistent in customer copy. Only the voided page says "This invoice was voided." (PayScreen.tsx) while the glossary says customers read "canceled". |
| Past due | **Past due** | Consistent ("Past due since Dec 1"); internal status string `overdue` never shown. |
| Receipt | **receipt** | Consistent; "Amount paid" (ReceiptScreen.tsx:59) vs "Paid" row (email). Fine. |
| Quote answer | Glossary bans **approve**; Hannah's quote design uses it | "Approve", "Approve and pay $300", "Approved", "Decline", "You declined" (QuoteScreen.tsx, quote-words.ts). UX_WRITING "Words we never use" lists `approve` and `declined`. Docs conflict. |
| Who | **Ryan** for the person, **we** for the company | Day-before email title "We're coming tomorrow" (date-messages.ts) vs text "Ryan is coming tomorrow"; `whoIsComing` falls back to "Ryan and the crew" (format.ts) while the text template and glossary say "We're coming". |
| Contact Ryan line | one form | "call or text Ryan at (970)..." (words.ts:52, actions.ts:25), "Text or call Ryan at" (words.ts:54,56), "call Ryan at" (pass/actions.ts:21,22; checkout), "Text Ryan at" (format.ts TEXT_RYAN_LINE), "text Ryan." (pass/actions.ts:63). |
| Inspection | **Mid-season inspection** (glossary also allows "July inspection") | "Add July inspection" (PassActions.tsx:50), "Add the mid-season inspection?" (:69), "Add a mid-season inspection?" (checkout-state.ts:29), "Yes, add July" and **"Mid-season inspection and tune-up"** (checkout-inspection.tsx:16; "tune-up as a name" is banned), "Your July inspection" (checkout-days.ts:31). |
| Text vs SMS | **text** | Consistent. No "SMS" on customer screens. |

## 2. Inconsistencies table

| # | Location | Says | Should say | Sev |
|---|---|---|---|---|
| 1 | booking-booked.tsx:101, booking-form-model.ts:47 | "Your Season Pass is set up." / "Set up my Season Pass" | Same word as checkout and emails: "reserved" (PROPOSAL: "Reserve my Season Pass") | High |
| 2 | words.ts:79 pill vs date-messages.ts | Pill "Booked"; email heading "Your X has a day"; text "is set for" | One word for a visit that has a day. Glossary says set/moved; pick and update the doc | High |
| 3 | PassActions.tsx:116-161 vs CancelVisitSheet.tsx | "Skip a visit" / "skipped" vs "Cancel visit" / "Canceled" | One verb (rule 2); pill already says Canceled | High |
| 4 | checkout-done.tsx:66, checkout-days-step.tsx:51 | "your pass page" | "your Trailhead account" (`ACCOUNT_NAME`) | High |
| 5 | RescheduleSheet.tsx:82, CancelVisitSheet "Canceled. We texted you a note." (words.ts:193) | "We texted you..." always | Booking form uses `channelWords`; email-only customers and `TEXTS_PAUSED` get an email. Say "We sent you..." (PROPOSAL) | High |
| 6 | TimingChoice.tsx:16,20; PreferenceDialog.tsx | "Earlier / Recommended / Later"; "We'll set the day in that window and email you the date." | Early season / Our recommended / Late season; "We'll schedule it about two weeks before and tell you the day and time." (`SCHEDULE_NOTE`) | High |
| 7 | TimingChoice.tsx:20 | "Mid May means the first two weeks of May." / "Mid October means the second week of October." | Remove. CLAUDE.md: day mapping is scheduler-only, never shown. The two definitions also disagree in shape | High |
| 8 | pass-page-model.ts:103 | "We'll text your date in June." (inspection) | Invented timeframe. Use `SCHEDULE_NOTE` or ask Hannah | Med |
| 9 | account/layout.tsx:7 | Default tab title "Your Season Pass" for Home, Visits, Details | "Your account" (page.tsx:9 already uses it) | Med |
| 10 | PassPageScreen.tsx:81 vs VisitsScreen.tsx:41, VisitPage.tsx:130 | "Book a visit" vs "Book Online" | "Book Online" (also account-messages.ts cancel email button) | Med |
| 11 | Reschedule button vs "Pick a new day" vs "Change this visit" | Three names for one action | One name; glossary bans "rescheduled" | Med |
| 12 | checkout-inspection.tsx:16 | "Mid-season inspection and tune-up" | Drop "and tune-up" | Med |
| 13 | Booking vs checkout day heading | "Pick your day" (booking-day.tsx:25) with legend "Day and time"; "Pick your days" (checkout); "Pick a time." (DAY_PROBLEM); "Pick a new day and time" | Align nouns: day, time | Low |
| 14 | Errors | Booking "Add your first name." (booking-form-model.ts:58) vs checkout "We need a first name for the visit notes." (checkout-state.ts:156) | One error pattern; "Pick your address from the list." vs "Pick your address from the list so we have it right." | Med |
| 15 | Cancel pass: three "no more charges" lines | "We won't charge you again." (email), "Nothing further is charged and no more visits are placed." (pass-page-model.ts:91), "Nothing more will be charged." (HomeScreen.tsx:88) | One sentence; drop "placed" (internal word) | Med |
| 16 | Cancel visit: "Nothing is charged." (cancelConsequence) vs "Nothing was charged." (visitCancelledMoney) | tense differs by moment | acceptable; note only | Low |
| 17 | pass-page-model.ts:105 vs :16 | "Your 2027 season is reserved." vs headline "Preference: ... " | fine; only note that pass-page titles end in periods ("This pass is canceled.") while peer headings do not ("Your season", "Your invoice") | Low |
| 18 | checkout-renewal.tsx:32 "Card ending 8888 on file" vs account "Visa ending 8888" vs booking "Visa ending 4242" | brand sometimes shown, sometimes not | One form: "Visa ending 4242" (words.ts brand via `brandWord`) | Low |
| 19 | AddToCalendar.tsx:22 "Apple or Outlook" vs emails/checkout "Add to Apple or Outlook calendar" | short vs long | Long form | Low |
| 20 | Money without separators: words.ts:50 `$${price}`, ReceiptScreen.tsx:59, paymentLine | "$1200" possible | `$1,200` like `dollars()` (format.ts); installs reach four figures | Med |
| 21 | account headings with periods | EmptyState titles "No visits yet.", "Nothing booked right now." vs headings without | Pick one for headings | Low |
| 22 | Contact-Ryan line variants (section 1) | 5 phrasings | One constant (`CALL_LINE` exists but is used once) | Med |
| 23 | PassCard.tsx VISIT_NAMES "Turn-on / Blowout / Inspection" vs "Spring turn-on / Fall blowout" everywhere else | short names on the card | Acceptable for space; note | Low |
| 24 | booking services.ts:97 "Core aeration" vs nav "Lawn Aeration" | | Match nav (CLAUDE.md) | Low |
| 25 | PayScreen.tsx "This invoice was voided." | "voided" | Glossary: customer-facing "canceled"; Voided is the record state | Low |

## 3. Copy-rule violations

- **Em dashes**: none in customer strings (the only hits are the validators and `MoneyCell`'s empty-cell glyph, which is admin). Pass.
- **Exclamation marks**: none found. Pass.
- **Words we never use**: `approve`/`declined` on the quote page, emails and texts (quote-words.ts, QuoteScreen.tsx, "Decline the quote", QuoteFlow.tsx:69-71). Hannah wrote these answers (design doc says her answers 3 to 7), so the fix is a doc fix: add the exception to UX_WRITING. "please confirm that day works" (date-messages.ts movedSentence) uses "please" for a routine step; rule says bare verb. "Tune-up" in checkout-inspection.tsx:16.
- **Invented promises, timeframes, prices**:
  - "We'll text your date in June." (pass-page-model.ts:103). Not decided.
  - "If it has to move, we tell you first and you can pick another day." and "We confirm it by text two weeks before" (format.ts:108 `CONFIRM_LINE`). The text claim is wrong for an email-only customer, and "two weeks" drops the "about" Hannah allowed in `SCHEDULE_NOTE`.
  - "Mid May means the first two weeks of May." / "second week of October" (TimingChoice.tsx:20).
  - "Ryan plans his route the day before, so changes this close go through him." (words.ts:57). A reason nobody recorded. Ask Hannah.
  - "Ryan will contact you about it." (words.ts cancelConsequence; visitCancelledMoney in account-messages.ts). A promise of action. design-rules.ts:47 itself says "No promise of what Ryan will do".
  - "Your place in the schedule is kept, and repair visits get priority." (PassUpsell.tsx:17). CLAUDE.md allows selling kept schedule and repair priority, so low.
  - "Price set at the visit" (services.ts:79) is a catalogue fact; fine.
- **Fragment drumbeats**: none of the banned pattern. Closest: "Paid by check, Venmo or cash already? Nothing to do." (PayScreen.tsx) and "Not now". Acceptable.
- **Negation lists / "not X, it's Y"**: none found in customer strings.
- **Fear framing**: none. Blowout line "before the first hard freeze" (format.ts RYAN_DOES) is a plain fact.
- **Internal words reaching customers**: "no more visits are placed" (pass-page-model.ts:91); "Needs a new day" pill (words.ts:84) is OK but the glossary calls the admin "Not done" state differently; "Your choice" appears as a step-error label (booking-form-model.ts:126).

## 4. Web screen vs text vs email for the same event

| Event | Web | Text | Email | Gap |
|---|---|---|---|---|
| Day set | Pill "Booked"; sheet "You're set for Tue, Apr 28 at 10:30 am. We texted you the day." | "Trailhead: your spring turn-on is Tue, May 5 at 8:00 am. Ryan will be there. Doesn't work? Pick another day: link" | Subject "Your spring turn-on is Tuesday, May 5"; title "...has a day"; button "Change this visit" | Booked / set / has a day. Web says "texted" regardless of channel |
| Day moved | "Moved to ... We texted you the new day." | "your X moved to {day} at {time}." | Subject "moved to Tuesday, May 5" | Aligned words; same channel claim issue |
| Two weeks out | Pass page: "We confirm it by text two weeks before and remind you the day before." | "is still {day} at {time}" plus "Last day to change online: Mon, Apr 26." | Subject identical to Day set (date-messages.ts) ("Your X is Tuesday, May 5"); title "...is in two weeks" | Email subject cannot be told apart from Day set. Web line says "by text" even for email customers |
| Day before | Account: "We'll text you the time the day before." (TIME_LATER) | "Ryan is coming tomorrow at 8:00 am for your X. Need to change it? Text Ryan at (970) 692-7270." | Subject "Tomorrow: your X"; title "We're coming tomorrow" | Title drops Ryan; email-only customers are told "We'll text you the time" |
| Cancel visit | Dialog title "Cancel your spring turn-on?"; done "Canceled. We texted you a note." | "your X at addr on Tue, May 5 is canceled. Nothing was charged." | Subject "Canceled: your X at addr"; "Changed your mind? Text or call Ryan ... to add it back." | Web "Nothing is charged." vs "Nothing was charged." (fine); web says "texted" only |
| Skip pass visit | "Lawn blowout skipped." | none | none | Different verb from every other cancel surface |
| Pass cancel | "This pass is canceled. Nothing further is charged..." | none | "Your 2027 Season Pass is canceled... We won't charge you again." | Three wordings (row 15) |
| Pass bought | "Your season is reserved" / booking "is set up" | none | "Your 2027 Season Pass is reserved" | Booking form off |
| Invoice | "Your invoice ... Pay $145 by card" / "Pay $115 with Visa ending 4242" | "your invoice for the X is $145, due Dec 1. Pay here:" | "Pay $145"; "Amount due"; "Due Tuesday, December 1" | Button labels differ (by card / with card / bare). Dates: Dec 1 vs Tuesday, December 1 |
| Receipt | "Paid Nov 20, thank you" ; "View the receipt" | none | "Paid, thank you" title; "Receipt: $145 for your X at addr" | Aligned |
| Quote | "Approve" / "Approved" | "Approve or decline here:" | "Approved: quote for..." | Aligned with each other; against UX_WRITING |

## 5. Capitalization, punctuation, formats

- Sentence case holds on headings and buttons. Exceptions that are deliberate: "Book Online", "Season Pass", "Text Ryan". "Save as image" (checkout-done) vs "Save card" fine.
- Periods: buttons have none (pass). Headings are mixed: periods on pass-page headlines and empty states, none on "Your season", "Your invoice", "Details". Step headings in the booking form are bare nouns ("Address", "Service", "Day", "Preference") while the checkout uses questions ("Where is the yard?", "How many zones does your system have?", "Pick your days"). Two heading voices for one flow.
- Step label "Preference" (booking-form-model.ts:23) vs account "Preferences" vs question "When would you like your fall blowout?" (preference-words.ts) vs dialog "When should we turn your system on?" (PreferenceDialog.tsx:30). Four phrasings for one question. The pass-page `timingQuestion` is the only one in Hannah's words.
- Dates: text "Tue, May 5"; email "Tuesday, May 5"; booking "Tuesday, April 28 at 10:00 am"; account list "Tue, Apr 28" (with year only in another year); invoice "Dec 1" on web and text, "Tuesday, December 1" in email; receipts "November 3, 2026" (`fullDay`) vs "Nov 3". Intentional by medium (short in texts, long where room), but invoice due day flips by channel; consider long on both web invoice and email.
- Times: "8:00 am", "10:30 am", lowercase, 12-hour everywhere. Pass.
- Phone: "(970) 692-7270" everywhere. Pass.
- Money: whole dollars, but thousands separator missing in `upcomingMoney`, `paymentLine`, ReceiptScreen (row 20).
- Contractions: used ("we'll", "didn't", "can't"). Pass. Email WHY lines use "You are getting this" (no contraction) while bodies contract; footer-only, low.

## Top 8 fixes

1. Replace "set up" in the booking form with the checkout's "reserved" (booking-booked.tsx:101, booking-form-model.ts:47).
2. Pick one word for a visit that has a day (booked vs set) and update the glossary; align the pill, emails and booking confirmation.
3. Replace "Skip a visit" on the pass tab with the visit page's "Cancel" (one verb, rule 2).
4. Remove "your pass page" from checkout-done and checkout-days-step; use "your Trailhead account".
5. Stop saying "We texted you" on the web; say what was sent by the customer's channel (as the booking form already does).
6. Delete `MID_MEANS` and the Earlier/Recommended/Later names; route PreferenceDialog to Early season / Our recommended / Late season and `SCHEDULE_NOTE`.
7. Remove invented lines: "We'll text your date in June.", "Ryan plans his route...", "Ryan will contact you about it.", and the "by text two weeks before" wording for email-only customers (`CONFIRM_LINE`).
8. Unify the small variants: "Book Online" button, "Update/Add your card", one contact-Ryan line, thousands separators in money, account tab title "Your account", and a UX_WRITING note settling the quote words "approve/decline".
