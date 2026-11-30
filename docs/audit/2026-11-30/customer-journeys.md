# Customer journeys: an end-to-end audit (Nov 30 2026)

Nine journeys walked in the order a customer meets them, screen by screen, from the stories and the code on `review-prototypes` (f90419e9). Each step names its story id (open it at `/?path=/story/<id>`). The same journeys, with these notes marked Fixed or Open, are the Storybook page **Journeys / Customer journeys**, and they are the first part of **Start here**.

What counts as a finding: a screen that repeats what another said, two filled buttons on one screen, a dead end, two screens that contradict each other, a default shown as if chosen, a step with no way back, a missing state, different words for one event on the screen, in the text and in the email, a question about something we already know, a counter that does not match the steps.

Fixes were applied only where no new words and no decision were needed, each as its own commit with a test or a story assertion. Everything else is a finding below; where new words would be needed they are marked PROPOSAL and were not applied.

## The journeys

### 1. A new customer books a one-off visit
1. `customer-booking-form--address-phone`: one address box with type-ahead, Step 1 of 7.
2. `customer-booking-form--address-typed-phone`: the search finds nothing, Street, City and ZIP appear.
3. `customer-booking-form--address-outside-area-phone`: a Boulder address says we don't serve it yet, with the six cities and Ryan's number.
4. `customer-booking-form--services-phone`: the service cards, the Season Pass first, Need a quote? last.
5. `customer-booking-form--service-repair-open-phone`: a card opens in place with what is included.
6. `customer-booking-form--details-repair-phone`: price, access, a note and photos.
7. `customer-booking-form--day-phone`: the calendar with the soonest day chosen, then the times.
8. `customer-booking-form--day-no-open-day-phone`: the days are full, a box for when would suit.
9. `customer-booking-form--contact-filled-phone`: name, email, phone, how we reach you, the terms line.
10. `customer-booking-form--card-phone`: Stripe's card form, drawn, with Not now.
11. `customer-booking-form--confirm-phone`: Review, one Change link per answer.
12. `customer-booking-form--booked-phone`: booked, Add to calendar and the account link.
13. The quote path: `customer-booking-form--quote-path-services-phone`, `--quote-path-details-phone`, `--quote-path-contact-phone` (Send to Ryan), `--quote-path-done-phone`.

### 2. A returning customer books
1. `customer-a-customer-we-know--same-email-address-phone`: the address carries On file and nothing about who.
2. `customer-a-customer-we-know--same-email-details-phone`: zones and access already filled in, each marked On file.
3. `customer-a-customer-we-know--same-email-contact-phone`: once the email matches, only the first and last name fill in.
4. `customer-booking-form--card-on-file-phone`: Use the card on file, or Use a different card.
5. `customer-booking-form--confirm-on-file-phone`: Review says On file.
6. Another email: `customer-a-customer-we-know--different-email-card-phone`, `customer-booking-form--card-other-email-phone` (no card on file offered).
7. A new address: `customer-a-customer-we-know--new-address-review-phone` (Review says New).
8. The office: `admin-requests--new-address-on-file` (Email differs from the one on file).

### 3. Buys a Season Pass, then the pass page
1. From a single visit: `customer-booking-form--details-turn-on-phone` (Make it a Season Pass).
2. The booking form's pass path: `customer-booking-form-season-pass--april-services-phone`, `--april-details-phone`, `--april-preference-phone`, `--july-preference-phone`, `--april-contact-phone` (no checkbox: one line, By continuing, you agree to the Season Pass terms and the Trailhead terms of service), `--april-card-phone`, `--april-confirm-phone`, `--april-booked-phone`.
3. The standalone checkout: `screens-checkout--walkthrough`, its contact step `screens-checkout--contact-terms-line` (the same one line), and mid-season `screens-checkout--mid-season`.
4. The website page: `customer-walkthrough-clickable--season-pass-page-screen`.
5. The pass page: `screens-passpage--asking-laptop`, `screens-account-season-pass-purchase--pass-page-april-phone`, and with no pass `screens-passpage--no-pass-phone`.

### 4. First login and every Home state
1. `customer-walkthrough-clickable--sign-in-screen`: the sign-in link, sent, unknown email, not sent.
2. `screens-account-home-nothing-booked--new-customer-phone` and the five other nothing-booked situations: Home advertises the services in season, Book Online the one filled button; `screens-account-home-nothing-booked--nothing-on-offer-phone` is the empty card, only when every service is off.
3. `screens-account--home-phone`: the next visit and the pass card.
4. `screens-account--home-asking-phone`: the quiet timing banner over the visit.
5. `screens-account--home-invoice-sent-phone`, `screens-account--home-past-due-laptop`: the invoice first.
6. `screens-account-season-pass-purchase--home-april-phone`: right after buying a pass.
7. `screens-account--home-pass-canceled-phone`: a canceled pass.
8. `screens-account--home-inside-cutoff-phone`: inside 24 hours, Text Ryan and Call Ryan.
9. `screens-account--visit-paid-phone`: the account's navigation.

### 5. A visit's life
1. `messages-booking-and-visits--day-set`: the day is set (text and email).
2. `screens-account--visit-booked-phone`: the visit page, Pick another day, Cancel visit, Add to calendar.
3. `blocks-reschedulesheet--timed-open-phone`, then `blocks-reschedulesheet--moved-phone`, then `messages-booking-and-visits--day-moved`.
4. `blocks-cancelvisitsheet--open-pass-phone`, `blocks-cancelvisitsheet--canceled-phone`, `screens-account--visit-canceled-phone`, `messages-booking-and-visits--canceled-by-you`.
5. `messages-booking-and-visits--two-weeks-out`, `messages-booking-and-visits--day-before`, `screens-account--visit-window-told-phone`.
6. `messages-booking-and-visits--on-my-way`.
7. `screens-account--visit-paid-phone`, `blocks-visitpage--photos-phone`, `screens-account--receipt-with-report-phone`.

### 6. Pays an invoice
1. `messages-billing--invoice`: the invoice text and email, one pay link.
2. `screens-pay-how-an-invoice-is-paid--invoice-phone`: the pay page.
3. `screens-pay-how-an-invoice-is-paid--stripe-card-phone`, or with a card on file `--saved-card-phone`.
4. `screens-pay-how-an-invoice-is-paid--processing-phone`, then `--paid-phone`.
5. `screens-pay--phone-paid`: the link opened again; `screens-pay--phone-cancelled`.
6. `screens-account--receipt-phone`, `messages-billing--receipt-card`.

### 7. Approves or declines a quote
1. `messages-requests-and-quotes--quote`: the quote text and email.
2. `customer-quote--open-deposit-phone`: the quote, Approve, Decline, Text Ryan, Call Ryan.
3. `customer-quote--card-page-phone`, then `customer-quote--approved-deposit-phone`.
4. `customer-quote--approved-no-deposit-phone`.
5. `customer-quote--decline-confirm-phone`, then `customer-quote--declined-phone`.
6. `customer-quote--replaced-phone`, `customer-quote--old-link-phone`.

### 8. The Preference request, and the texts and emails in order
1. `messages-season-pass--preference-request`: the text and the email, Pick when.
2. `screens-account--visit-asking-phone`: the visit page the link opens, with the banner.
3. `screens-account--details-preferences-phone`: the same choices kept for every season.
4. `messages-overview--table`: every message in the order of the journey.
5. About two weeks before: Day set, Two weeks out, Day before (journey 5).

### 9. Errors and empty states
1. `blocks-customererror--phone`, `blocks-customerloading--account-home-phone` and the other loading shapes.
2. `screens-account-not-found--phone`, `screens-pay-not-found--phone`.
3. `screens-account--visits-empty-phone`, `screens-account--visits-nothing-ahead-phone`, `screens-account--visit-no-photos-phone`, `screens-passpage--no-pass-laptop`.
4. `blocks-reschedulesheet--no-open-days-phone`, `blocks-reschedulesheet--refused-phone`, `blocks-cancelvisitsheet--refused-phone`.

## Findings

| # | Journey, step | What is wrong | Sev | Fix (no new words) | State |
|---|---|---|---|---|---|
| 1 | 1, quote path then Back | Back from Need a quote? left the form in quote mode: "Step 0 of 4", no Back button, and Continue after picking a repair went to Address | High | The service step makes the form a booking again | Fixed |
| 2 | 9, not-found pages | Two filled buttons: the way on and Text Ryan (`PayNotFound`, `AccountNotFound`) | High | Text Ryan and Call Ryan outline (`quiet`), as on the error screen | Fixed |
| 3 | 5 and 9, Reschedule and Cancel refused | "Try again, or text Ryan." was added after every refusal, so the cutoff refusal named Ryan twice and told the customer to retry something that cannot change; one handler string had no full stop | High | The suffix only after the sheet's own fallback; the full stop added | Fixed |
| 4 | 5 and 8, visit with no day | The visit page said "To pick another day, text Ryan." with a filled Text Ryan under "We'll schedule it about two weeks before" | High | Shown only for a visit inside the cutoff (`reschedule: "text"`), as Home does | Fixed |
| 5 | 3, the two ways to buy a pass | Mid-season the checkout drops the turn-on ("the visits still ahead") while the booking form adds next spring's; the checkout shows a season total, the booking form deliberately none; the checkout asks a day only, the booking form an exact time; only the checkout offers the July add-on | High | Route both through one model | Fixed |
| 6 | 1, no open day | A request for a day still asks for a card ("Charged after the visit."); the day step says "We'll call you", Review says the phone, Done says the email | Med | Leave out the card step on that path; the day step's sentence on Review and Done | Fixed |
| 7 | 1, booked | Done says "You pay by card, check, Venmo or cash." after a card was saved, against the card step's "Charged after the visit." | Med | Reuse the pass line for a saved card; keep this one for No card | Fixed |
| 8 | 1, Review | Rows were not in the order the steps asked them | Low | Address, service, details, day, contact, card | Fixed |
| 9 | 3, reserved | "We'll schedule it about two weeks before..." printed under each preference visit (twice in January) | Low | Said once under the list, as on the pass page | Fixed |
| 10 | 8, visit page while asking | The banner and the line under the band said the same sentence | Med | The line is left out while the banner shows, as Home does | Fixed |
| 11 | 8, visit page while asking | When reads "Our recommended, mid October", the default on file, as if the customer had chosen it | Med | Leave out When while asking | Open, decision |
| 12 | 5, visit with an invoice | "Repair: $115 unpaid, due Dec 1" in the banner and "Invoice sent, due Dec 1" in the Money item | Low | The Money item is left out while the banner shows | Fixed |
| 13 | 6, receipt page | Line prices printed `$1200` | Low | `usd()` | Fixed |
| 14 | 6, invoice email | The preheader said "see the job in your account" | Med | The proposed email's own "see it in your account" | Fixed |
| 15 | 7, quote texts | "Trailhead: Your quote..." capitalised after "Trailhead:", unlike every other text | Low | Lowercase | Fixed |
| 16 | 6, could not open | The story's message differed from the live action's | Low | The live words | Fixed |
| 17 | 4, Home past due | The only filled button is Book Online on the empty visit card; Pay now is outline | Med | Pay now filled when past due | Fixed |
| 18 | 4, canceled pass | The story passes no pass, so the canceled sentence never shows; with it, Book Online would show twice | Med | Pass the canceled pass; drop the link in the sentence | Open, other owner (Home) |
| 19 | 4, January purchase | Home and the Season Pass tab disagree about the same visit (the fixture has no preference) | Med | Add the preferences to the fixture | Open, other owner (Home) |
| 20 | 5, pass tab Cancel a visit | A second cancel flow with other words, no reason box, a filled button, and visits inside 24 hours offered | Med | Each row opens that visit's own Cancel sheet. The office's Cancel a visit in Change the pass now has the same words and one optional Reason box, the destructive Cancel visit, and no 24-hour cut-off for staff (`passes.skipVisit` keeps the reason) | Fixed |
| 21 | 5 and 8, Day set then Two weeks out | Scheduled about two weeks before, the customer can get Day set and Two weeks out within days | Med | Skip Two weeks out when Day set or Day moved went out less than seven days before it (`dayToldRecently`, `src/lib/messaging/two-weeks-rule.ts`, read by the daily run); Day before unchanged | Fixed |
| 22 | 8, Preference request | Details says "We use your choice every season." yet the request is sent each time; nothing says what happens with no answer | Med | Hannah, Nov 30 2026: "If preference goes unanswered, then we'll still set a time for them, and they can change it later." Her sentence, "We'll still set a time for you, and you can change it later.", is said once on the banner, its dialog, the text and the email; the scheduler already reads no preference as Our recommended (now tested) | Fixed |
| 23 | 6, paid | "View the receipt" goes to the visits list from the thank-you page and to Stripe's receipt from the pay page | Med | One receipt address | Fixed |
| 24 | 7, approved | After Approve nothing says what happens next ("View the receipt" for a deposit now opens its receipt page, finding 23) | Med | The existing sentence, by the customer's channel: "Ryan sets the day and we {text, email} it to you." under Approved on the quote page, in the approved text and in the approved email | Fixed |
| 25 | 6 and 1, receipts | "Your receipt is on its way by email" and "We email your receipt." while receipts go by text or email | Med | The pay page drops "by email" ("Your receipt is on its way, and it is in your Trailhead account."); the booking form's Done says "We send your receipt by {text, email or text and email}." from the customer's choice (`receiptLine`, PROPOSAL) | Fixed |
| 26 | 5 and 8, text promised to email-only customers | "We'll text you the time the day before." and "We'll text you when Ryan has one." | Low | Worded by the customer's channel (`src/lib/portal/channel-words.ts`: the booking form's choice, else a mobile is text and no mobile is email; "send" where the screen cannot know it yet): "We'll {text, email} you the time the day before.", "We'll {text, email} you when Ryan has one.", "Ryan sets the day and we {text, email, send} it to you." on the account, the checkout days step and done step, the purchase confirmation and the add-inspection dialog (PROPOSAL for the email and send forms) | Fixed |
| 27 | 6, reminder after the due day | The reminder still says "due Dec 1" while the page says Past due | Med | PROPOSAL: "...is still unpaid, past due since {due}." | Open, words |
| 28 | 5, day-before email | The title "We're coming tomorrow" drops the name the text and lead give | Low | PROPOSAL: "Ryan is coming tomorrow" | Open, words |
| 29 | 9, Reschedule no open days | "No open days left in this window. Text Ryan." ("window" means the two-hour window to a customer; Text Ryan is the button under it) | Med | Cut to "No open days left." | Open, approve the cut |
| 30 | 9, account not found | The line repeats the title and the buttons, and says "visit" for a receipt link too | Low | Drop the line | Open, approve the cut |
| 31 | 7, old quote link | "text or call Ryan" twice, and drawn unlike PayNotFound | Low | PayNotFound's layout with the existing strings | Open |
| 32 | 3, Inspection step | "you can add it later by replying to any of our emails" promises reply handling that does not exist | Low | Remove the clause | Open, approve the cut |
| 33 | 2, card on file | "Use the card on file" is both the caption and the toggle | Low | Drop the caption | Open |
| 34 | 2, a different address after a known one | The old yard's zones and access carry over without the On file mark | Low | Clear them when the address changes | Open |
| 35 | 1 and 3, stories and docs | Stale story text: "missing phone and terms", "the summary at the top", "Seven steps" for an 8-step April pass; CLAUDE.md says six counted steps, the code counts seven | Low | Rename or delete | Open |

## The top 10 to fix first

1. One Season Pass purchase (finding 5): today the two paths sell different things mid-season.
2. The no-open-day request (6): no card step, one promise about who calls.
3. Pay now filled on a past-due Home (17).
4. The pass tab's own cancel flow (20): one cancel sheet per visit.
5. Done after a saved card (7): the payment line must match the card step.
6. Receipts and texts promised by one channel (25, 26): say what we send by the customer's channel.
7. One receipt address after paying (23).
8. What happens after a quote is approved (24).
9. Ask a preference only when we do not have one (22), and say what happens with no answer.
10. Day set and Two weeks out in the same fortnight (21).

Fixed in this branch: findings 1, 2, 3, 4, 8, 9, 10, 12, 13, 14, 15 and 16. Fixed after it (journey-fixes-2, the owner's six decisions): findings 5, 6, 7, 17, 20 and 23. Fixed after that (journey-fixes-3, the owner's decisions of Nov 30 2026): findings 21, 22, 24, 25 and 26, and the office side of 20.
