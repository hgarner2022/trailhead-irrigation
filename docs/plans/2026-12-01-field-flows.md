# The field app's flows: what exists, what is new

Date: Dec 1 2026. Why: Hannah asked "did we already have that? we didn't talk about that flow." The previous helper added flows nobody discussed. This lists every flow, action and sheet in the field app, says where it already exists in the office admin, and says whether it is shown now. Nothing is deleted: a hidden flow keeps its code and its story and is not reachable from the walk or the screens.

Rule used: shown = a flow Hannah asked for by name (book jobs, send quotes, collect payment, On my way, Mark done, my day and week, the office door; her Dec 1 roles table adds notes, photos, checklists and add customers) or a flow that exists unchanged in the admin and is needed to finish a visit. Everything else is hidden until she says yes.

| Flow | What it does | Where it already exists | In the field app now? |
|---|---|---|---|
| My day | Today's visits, next visit lifted out | Home's Today (Nov 17 2026, Today money strip, By job / By person); Hannah asked for "see my day" (Nov 30 audit, `docs/audit/2026-11-30/field-app.md`) | Yes |
| My week / Schedule | The next days, read only; Ryan's has the people picker | Schedule Week and Day (Nov 18 2026); picker and "a tech sees only their own" are Hannah's Dec 1 roles (`docs/ROLES.md`) | Yes |
| Visit | One visit: street, way in, Directions, Call, Text, what is included | Visit panel "At the property" (Nov 17 2026) and the job flow (`design/JobFlow.tsx`) | Yes |
| On my way | Texts the customer you are coming, asks first, once per visit per day | Visit panel footer On my way (Nov 18 2026, step 3 of the holistic design) and `JobFlow` Today to Active | Yes |
| Mark done | Writes done, then asks how it is paid | Visit panel Mark done (Nov 18 2026, `docs/plans/2026-11-18-done-and-paid-design.md`) and `JobFlow` Complete | Yes |
| Arrived | A step between On my way and Mark done | Nowhere. NEW, invented, Hannah said no | Removed everywhere (Dec 1 2026) |
| Collect: card on file | Charges the card as agreed | `CollectPayment` (Nov 18 2026) | Yes |
| Collect: check, Venmo, cash | Records the payment, optional reference | `CollectPayment`, `payments.record` (Nov 17 2026) | Yes |
| Collect: Send an invoice, Pay later | Texts a pay link; or leaves it unpaid | `CollectPayment`, `invoices.send` (Nov 17 2026) | Yes |
| Tap to Pay on iPhone | Take a card by tap | Nowhere. NEW (the Nov 30 plan), not discussed as a screen | Hidden (the "Coming soon" row is gone) |
| Notes | Add a note on the visit | Notes and history, `events.note` (Nov 2026 step 5); roles table Dec 1 | Yes |
| Photos | Add a photo from the camera | Photos block (Nov 18 2026 step 5); roles table Dec 1 | Yes |
| Checklist | Tick the service's steps | `src/lib/checklists.ts`, the Checklist block; roles table Dec 1 ("checklists wait on their own feature") | Yes |
| Not done (reason, then Pick a new day or Later) | Visit stays on its job as Not done with its reason; next step is the Move dialog's calendar and times (texted or not) or Later (Unscheduled first, a Season Pass visit back in the pass list) | `NotDoneDialog` in the office (Nov 30 2026) and the same model in `not-done-flow.ts`; Hannah approved the changed flow for both doors, Dec 1 2026 | Yes |
| Problem sheet ("Needs a quote or a repair") | A reason row that opens Send a quote | Nowhere. NEW, invented | Hidden (the row was never wired; the sheet is Not done's) |
| Book a job | Pick customer, service, day; text the customer | New job sheet (Nov 17 2026) and the booking calendar; Hannah asked for it | Yes |
| Send a quote | Lines, total, send by text or email | Quotes (Nov 20 2026 requests and quotes research; QuoteSheet in the office); Hannah asked for it | Yes |
| Add customer | Name, mobile, street | Customers New job sheet creates a customer; roles table Dec 1 | Yes |
| Cancel a visit or job | Cancels with Undo | `CancelVisitDialog`, `jobs.cancel` (Nov 18 2026); roles table says a tech may | Not in the field app: on the office door |
| Refund | A negative payment row | Visit panel More > Refund (Nov 17 2026) | Not in the field app: on the office door |
| Edit price or a line | Change a line | `lines.update` (Nov 17 2026) | Not in the field app: on the office door |
| Send a text to the customer | A free text from the visit | Visit panel Send a text (Nov 18 2026) | Not in the field app (Text opens the phone's own Messages) |
| Needs action | The office's own list of what needs a person | `NeedsAttention` on Home (Nov 2026) | Yes, on My day (Dec 2 2026): an admin reads every row, a tech the rows about their own visits. The separate Inbox list and the bell stay hidden: Needs action IS the list |
| Push notifications | A push for an alert the office already raises | Needs action rows and the messages to the crew; Hannah said yes Dec 2 2026 | Yes, in the prototype (table below); real sending is on the real-build list |
| Search | Find a customer or job | Cmd+K `CommandSearch` in the admin (Nov 18 2026) | Yes (Dec 2 2026): the shell's magnifier on every screen; a tech finds the customers and jobs of their own visits, an admin everyone; New customer is the last row |
| Jobs, Quotes, Invoices lists | The office's lists | The admin screens; "the office door" is Hannah's | Yes, under More |
| Reports, Settings | Admin only | Admin; roles table Dec 1 | Yes, under More for an admin; not listed for a tech (a direct link answers "That page is not yours.") |
| More | The rest of the office, one list | Hannah's "office door"; the four tabs are in the Dec 1 design doc, not separately approved | Yes (Inbox and Search rows removed) |
| Sign in | Email, link or code | The admin's sign-in; the field's sentences are NEW | Hidden from the walk (story kept) |
| Permission prompts | One sentence before the system prompt | Nowhere. NEW | Notifications: asked in context on My day when the first visit is assigned (a story; NEW words). Location and camera: hidden from the walk (story kept) |
| Offline banner | "No signal. N waiting to send." | Nowhere. NEW | On Collect with no signal (a story): the card's Charge button is off up front with "No signal."; hidden from the walk otherwise |
| Update required | Forces an app update | Nowhere. NEW | Hidden from the walk (story kept) |

## What still needs Hannah's yes
Sign in, the location and camera asks, update required, and every NEW word: the one list is in `docs/plans/2026-12-01-field-parity-matrix.md`, section 7.

## Audit: Send a quote (the field quote is the office quote)

Source: `src/app/(admin)/admin/_screens/design/quotes/` (`quote-model.ts`, `quote-deposit.ts`, `NewQuoteSheet.tsx`, `QuoteEditor.tsx`, `QuoteDialogs.tsx`), `docs/plans/2026-11-20-requests-and-quotes-research.md`, the customer page `src/app/(checkout)/quote/`, `src/lib/jobs/tax.ts`. The field flow is `QuoteFlowScreen` (four screens) over `quote-flow-model.ts`, which builds the office's own shapes.

| Office quote has | Field has | Gap closed |
|---|---|---|
| Customer and property (search, or a new one: name, street, town, phone, email, access) | Step 1 Customer: search, "On file" mark, New customer (name, mobile, street, town, email) | Yes (access note not asked; the office asks it only for a new customer) |
| What is this for? (the booking catalogue, ending in Something else) with the catalogue price | Step 2: the price book is the catalogue, priced by the zone count (`serviceCost`) | Yes |
| Lines: name, description, quantity, price of one, edit, remove; Leave empty while the line has no price | Add a line sheet (Name, Description, Quantity, Price of one), Edit line, Remove this line | Yes |
| Total; tax per line when Billing collects it | Total, with Subtotal and Sales tax rows only when `collectsSalesTax` is on | Yes |
| Deposit: None, Dollars or Percent, frozen as dollars, never above the total, in words when wrong | Step 3 Deposit, the same `depositOf` | Yes |
| "A line after the words, if you want one" | Step 3 | Yes |
| Send by Text, Email or Both; "No email on file", "No mobile number on file" | Step 4: the same three, greyed with the same reasons | Yes |
| What the customer sees: the quote page (Your quote, lines, total, "Deposit due when you approve") | Step 4 draws the same blocks (`PriceLines`, `PriceTotal`) and words | Yes |
| Draft, then Sent (then Approved, Declined, Replaced, Archived) | Save keeps a Draft from any step; after Send the screen says Sent and where it went; the other states are read on the quote | Sent shown; Approved and the rest are the office's pages |
| Send without notifying, reminders, Revise, Archive, Approve for the customer | Not in the field (office door) | Hidden; needs Hannah's yes |
| NOT in the office yet (flag) | A discount, optional or recommended lines, a valid-until day, a message to the customer beyond the one line, photos or attachments, internal notes on the quote, a "how requested" field | Not built here either; the field must not invent them |

## Audit: Book a job

Source: `NewJob.tsx`, `NewJobService.tsx`, `NewJobPass.tsx`.

| Office has | Field has | Gap closed |
|---|---|---|
| Customer (search or new), property | Find a customer, New customer (name, mobile, street, town, email) | Yes |
| What are we doing? (Season Pass or a service) | Service rows with prices (Season Pass is sold at the office) | Season Pass not in the field (needs Hannah's yes) |
| Zones | Zones box | Yes |
| Day (optional) and time, the soonest open day preselected | DayCalendar with Any time, "No day yet" | Yes |
| Who | Who rows when more than one person | Yes |
| Notes | Notes | Yes |
| Access line for a new customer | Not asked | Gap, flagged |
| Photos | Not in the office's New job either | n/a |
| Texts the customer the day (date-set words) | "Book and text Amy" is the pinned primary | Yes |

## Audit: Collect

Source: `blocks/CollectPayment.tsx`, `lib/money/collect.ts`.

| Office has | Field has | Gap closed |
|---|---|---|
| Amount due from the lines | The amount, large | Yes |
| Card on file first and chosen ("Charge the card as agreed", "Charges $95 to the Visa ending 4242 and emails a receipt") | Same | Yes |
| Check, Venmo, Cash with a reference (Check number, Venmo handle) | Same | Yes |
| Amount received (a visit with no price yet) | Added: the box shows and the primary waits for it | Yes |
| Record without notifying (no receipt) | Added under a handed payment | Yes |
| Send an invoice, Pay later (no card) | In the flat list | Yes |
| Paid another way | The flat list is always open | Yes |
| Tax and discount lines | Tax is in the lines' total; the office has no discount | n/a |
| Tip | The office has none and no teardown app showed one | Not built; Hannah decides |
| Partial payment | Only through "Amount received" on an unpriced visit, as the office | Same as the office |

## Step 0 decisions (Dec 1 2026; Hannah said "fix it", so these are the defaults the build follows)

| Question | Decision |
|---|---|
| (a) What a tech sees | Only customers and jobs tied to their own visits, plus search to find or add a customer. The schedule is their own. |
| (b) Quote approval in person | Both, exactly as the office quote has them: the customer's link on their own phone, and "approve by hand". |
| (c) Primary colour and body size | The brand orange primary (`primary-dark`) and the admin phone's body size (one system); the field adds only 48 pt hit areas. |
| (d) Hidden flows | Search comes back (the office has Cmd+K; the shell's magnifier). Needs action comes back on Home; the Inbox IS that list (no bell). The Problem sheet stays hidden (Not done covers it). |
| (e) Offline | Reads come from the cache; only notes, photos and Mark done queue. Book, Quote and a card Collect need signal and say so in the existing words. |

## What steps 1 to 3 and 11 built (Dec 1 2026)

One shell: the field app runs inside the office's phone shell (`DesignShell` over `AdminShell`) with the office bar (`AdminTabBar` with `mine`: My day in Home's place, Schedule, Customers, Jobs, More as the office More sheet with its counts). `FIELD_TAB_ITEMS`, "My week", the field's own tab bar (`AppTabBar`) and the field More screen are deleted. A tech's visit bar is an admin's (`visitBar`); the API scope (`write` for a tech, limited to their own visits and customers) is NOT changed: that is the one code change left in step 2, and it needs `src/api/v1/visible.ts` to limit writes before a tech is given `write`. Dead ends open the office's pages inside the shell: a Customers row opens the customer page, a Jobs row the job page, a Week row the visit, More opens Quotes, Invoices and Requests. Words: Complete (not Done), Late (not Past its window) on the visit and the pills; "Admin", not owner.

## Step 3 and 11 finished (Dec 1 2026, evening)

Every dead end opens the office's REAL page by id, from the walkthrough's world (the same rows, customers, quotes, requests and invoices): Customers and Jobs are the office's own phone lists (`RouteScreen`), a row opens THAT record with a way Back, More opens Requests, Quotes, Invoices, Reports and Settings (an admin gets the real screens; a tech is told "That page is not yours." because the shared More sheet cannot hide them without changing the shell). The field's own short Customers and Jobs lists and fixtures are gone. Inputs are the shared 16 px `Input`. `button.tsx` comments say 48. The pinned bar is fixed above the shell's bar. Still open and not mine: the tech `write` scope in the API; the office Jobs grid's row of filter menus (one Filter sheet is the office grid's change).

## Real build

Backend gaps found while moving Book a job onto the office's New job (the field and the office share them):
- **Pass visit timing preference.** `passes.sell` takes only a day per visit. The pass timing rule (`2026-12-01-pass-timing-rule.md`) wants an exact day and time for a visit inside `exactWithinDays` and a timing preference (Our recommended, Early season, Late season) otherwise; `passes.sell` needs a preference field per visit.
- **`notify` on `visits.create`.** Booking with a day always texts or emails the customer. A "tell the customer or not" choice needs a `notify` flag (default true), as `visits.move` already has.


## Final pass (Dec 2 2026)

- **Not done, then Later** takes the visit off My day and the week; it waits first on the Schedule under Unscheduled with its reason, and Undo puts it back (`FieldStop.notDone`, `unscheduledStops`, tested in `field-parity.test.ts`).
- **Pay later** follows the office's rule with no exception: only with no card, last in the list. The quiet second "Pay later" button the field showed for a customer with a card is gone; leaving the screen ("‹ Today") leaves the visit Complete and unpaid, as the office's page does.
- **A tech's lists and search** hold only the customers and jobs tied to their own visits (`field-search.ts`); **More** has no Reports or Settings for a tech.
- **Phone lists** (Jobs, Customers, Invoices, Requests, the Schedule's List) have one search box and one Filter button and sheet; no Columns, no Export.
- **No prototype controls inside the phone**: the flow strip and the job-state chips are the walkthrough guide's only.

## Push notifications (Hannah said yes, Dec 2 2026; prototype only)

Rule: **no invented events.** A push is sent only for something the office already raises: a Needs action row (`Attention` kinds, stored `admin_alert` kinds) or a message to the crew (`src/emails/messages/catalog.ts`, "To the crew, not the customer"). The title is that alert's existing name; the body is its existing sentence (a crew text without its "Trailhead: " opener and its link, because the app's name is on the push and a tap opens the record). Model and tests: `src/app/(admin)/admin/_screens/field/push-model.ts`, `push-model.test.ts`. Stories: Admin / Tech view / Push notifications.

| Push (title) | When | Source of the words | Who gets it | Body (example, existing words) | A tap opens | Sound or silent |
|---|---|---|---|---|---|---|
| Crew assigned | A visit is given or moved to a person | Crew message `crew-assigned` (`crewAssignedText`) | The person on the visit; admins | "Fri, Nov 13 at 9:00 am, Repair, Paul Anderson, 312 Cherry Ave, Lafayette." | The visit | Sound |
| Customer change | A customer moves or cancels their own visit | `admin_alert` kind `customer-changed` (`src/lib/portal/alerts.ts`), the Home row and the staff text | The person on the visit; admins | "Amy Dawson canceled Repair, Wed, Nov 18, Erie. The day is free." | The visit | Sound |
| A quote was decided | A customer approves or declines a quote | Crew message `quote-decided-staff` (`quoteDecidedStaffText`) | Admins | "Andrea Dalton approved quote Q-2026-0007, $1,200." | The quote | Sound |
| A new request | A request comes in | Crew message `new-request-staff` (`newRequestStaffText`); the Home row "Quote request" | Admins | "New request from Rosa Delgado, Christmas lights, Louisville." | The request | Sound |
| Card failed | A card charge did not go through | Needs action kind `charge-failed` (`src/lib/admin/shape.ts`) | Admins | "The card for Marcus Bell didn't go through; Marcus has the update link" | The customer | Sound |
| Late jobs | A visit's day passed without Mark done | Needs action kind `not-closed`; the crew email "Late visits" | The person on the visit; admins | "Nick's repair on Nov 11 is late" | The visit | Sound |
| Text problem | A text came back undelivered | `admin_alert` kind `text-undelivered` (`src/lib/messaging/delivery-report.ts`) | The person on the visit; admins | "Text not delivered: Paul, date set. Filtered by the carrier." | The visit | Silent (badge only) |
| Done, unpaid | A visit is done and nothing is collected | Needs action kind `owed` | The person on the visit; admins | "Amy's blowout is done, $95 unpaid" | The visit | Silent |
| Invoice past due | An invoice passed its due day | Needs action kind `overdue` | Admins | "Marcus Bell's bill of $145 was due Nov 12" | The invoice | Silent |
| Card expiring | A card on file expires before the next visit | Needs action kind `card-expiring` | Admins | "The card on TH-2027-0008 expires before the October blowout" | The customer | Silent |
| New pass | A Season Pass is bought | `admin_alert` kind `new-pass` (`newPassMessage`) | Admins | "New Season Pass: Andrea, Erie, 8 zones" | The job | Silent |

**Not sent, because the office raises nothing for it** (the field invents no event): a customer's reply to a text (two-way texting is not built; no row, no message), and a payment received (it shows as Paid on the visit; the office has no alert for it). A payment that FAILED is "Card failed" above.

**Sentences I had to write (flagged, in the matrix's list of new words):** the ask before the system prompt, "Tell you when a visit is assigned to you?" with "You can change this in More."; the More row and screen title "Notifications"; "Badge only" as the story's label for a silent push. No push title or body is new. Note for Hannah: the existing Home row for an overdue invoice still says "bill" ("bill of $145 was due"), a word she retired on Nov 18; the push repeats the row as it is, so fixing the row fixes both.

**Who:** `pushRecipients`: every admin gets every push; a tech gets a push about a visit only when it is theirs; a person who turned a kind off gets none of it.
**Settings:** More > Notifications, one row per kind, on or off, in the alert's own name; a tech's list holds only the kinds a tech can be sent (Crew assigned, Customer change, Late jobs, Text problem, Done, unpaid).
**The ask:** once, in context, on My day when the first visit is assigned; never at launch. "Not now" asks nothing more.
**Which are silent** is my proposal (things that need a person now make a sound; things that only wait in Needs action raise the badge); Hannah decides.

### Real build (push)

- APNs through Expo (`expo-notifications`, an APNs key, a device-token table per person) and a sender that fans one alert out to `pushRecipients`.
- A `push_off` set per person (the settings screen writes it); the same set should silence the staff text for that kind, or the two will disagree.
- "Crew assigned" needs its trigger: today no code sends the crew text when a visit is given or moved to a person (`catalog.ts` marks it "not built").
- A push's tap target is a deep link to the record (`/admin/schedule?visit=`, `/admin/jobs?job=`, the signed-in app's own routes).
- The badge count is the person's open Needs action rows.


## The app's shape (decided Dec 2 2026, after `docs/plans/2026-12-02-field-jtbd-research.md`)

- **ONE Schedule, and it opens on today.** "My day" and "Schedule" are one place. On today it is the next visit as the top card, the rest in route order, done ones under them with their money word, and the pinned On my way. A **day strip** under the title goes to any of the next days or to **Week** (the days ahead in one list, Unscheduled first); **Today** in the strip snaps back. Built: `field/DayStrip.tsx`, the today view is `MyDayScreen`, another day is `MyWeekScreen` for that day.
- **Inbox** is the second place, with a count on the bar: **Needs action** (the office's own block: what changed on my day, what needs an answer; a tech reads the rows about their own visits, an admin all) over the **message threads**. A row opens the thing itself.
- **A tech has two places, Schedule and Inbox, and nothing else** in the bar: no More, no Search, no "+". Their account button is at the top right. **An admin has Schedule, Inbox, Search and More**, and "+" in the top bar on every screen. The bar is ONE config, `fieldTabs(role)` in `src/components/blocks/admin-nav.ts`; no screen assumes its length or order.
- **An admin's Schedule** has the people switch (Me, each person, Everyone: the office's `PeopleMenu`) and one line per person on today ("Aaron Lee: 1 of 5 done, 1 past its window"), then one line of the day's money in the office's Today strip's words (Today, Done, Ahead, Unpaid). A tech sees only "N of M done".
- **Needs action count:** one quiet row on the Schedule's today ("Needs action 4") that opens the Inbox; nothing at zero.
- **More (an admin's)** holds, in the rail's one order, Customers, Requests, Quotes, Jobs, Invoices; then Notifications; then who is signed in and Sign out.
- **Reports and Settings live on the desktop.** They are in the app for nobody, admin included.
- No time clock (decided: never).

**What the decided bar leaves open (not built, said plainly):** a tech has no More, so from the bar a tech cannot reach the Customers or Jobs lists, the notification settings, or the "+" (Book a job, Send a quote, New customer) and the search; they reach a customer from a visit or a thread. `docs/ROLES.md` still says a tech books jobs, sends quotes and adds customers: the research's "a tech has two places" and that table disagree, and Hannah decides which gives. The code for a tech's scoped search and lists is built and tested (`field-search.ts`) and is one prop away. The research also wants the tech's name at the top right to open "his hours and Sign out": the office's account menu is there, hours are not built.

## Messages (the Inbox's threads)

| Piece | What it is | The office's part it reuses |
|---|---|---|
| Conversations | One row per customer: the name, the last message, then its kind, channel, day and how it went ("Reminder · text · Nov 11 · Delivered", "Not delivered: Filtered by the carrier"). A conversation whose last message had trouble is first, then the newest. Search by name, street or phone. A tech reads their own customers' conversations; an admin everyone's | `Message` rows (the Messages block, `message_log`), `messageMeta`, `statusWords`, `deliveryWords`, `PhoneList`, `field-search.ts` |
| Thread | The customer's messages, oldest first. The app's own messages (date set, reminder, receipt, invoice) are quiet centred rows; a text a person wrote (a text from the office, On my way) is a bubble. Each has its kind, channel, day and delivery words. Links: Open customer, Open visit (the visit the newest message was about) | `MessageThread` (new option `quietAutomatic`), `KIND_NAMES` |
| Reply | ONE pinned button, **Send a message**, opens the office's dialog: the channel, the fixed "Trailhead:" opener, the count, "What Nick will see", and "Reply STOP to opt out." only on the first text to a number. The sent message joins the thread as "Text from the office" | `MessageDialog`, `firstText` |
| Texts paused | The office's own line in the thread ("Texts are paused. This goes by email to ..." or "Texts are paused and this customer has no email."); with no email, Send is off | `pausedLine` (`texts-paused.tsx`) |
| States | No messages yet (the office's words), loading rows, the office's error state with Try again, "No signal." (reading is the phone's copy; Send is off until there is signal) | `EmptyState`, `AdminErrorState`, `OfflineBanner` |

**Flagged, not faked: inbound replies need the two-way texting build.** The office's messages are one-way today: `src/lib/messaging/inbound.ts` acts only on STOP and START, `MessageThread`'s own comment says "one-way, so there is no reply box", and no table, type or fixture models a customer's reply. So the field shows the outbound history only: no inbound bubbles, no unread dot, and no "customer replied" push or Needs action row (item 4 of the brief). "Unread first" is drawn as "trouble first" (the last message was not delivered), which is the only thing in the data that needs a person. When two-way texting is built (an inbound row in `message_log` with a direction, an unread mark per person, the alert kind), the list gets the dot and the thread the left-hand bubbles with no change of shape.
**Also flagged:** the office has no message templates to pick from in Send a message (Settings > Messages edits the automatic ones), so the field has none. The reply is the office's dialog opened from the pinned bar, not a composer drawn inline, so there is one composer in the product.

## Directions, Call and Text in the real app (Dec 2 2026)

- **Directions** hands off to the phone's default maps app (Apple Maps or Google Maps) with directions to the address; coming back to the app lands on the same stop. It never opens a website. The URL builder (`directionsUrl`, `field-model.ts`) stays for the real build, behind `ContactActions`' `live` prop (or `onDirections`). In Storybook it opens a small stand-in sheet that says so.
- **Call** is the phone's dialer (`tel:`). In Storybook it opens a stand-in sheet ("Calls (303) 555-0103") and does not navigate.
- **Text** is always the in-app message thread (logged, the office's Send a message), from the next-visit card, the stop screen and the customer page alike. It is never an `sms:` link to the phone's own Messages app; a test checks that no `sms:` href exists in the field app.
- In a window wider than a phone, every field story shows the app inside a centred 430 px phone frame with the label "Team phone app: Aaron, tech" or "Ryan, admin" (story chrome, `field-frame.tsx`); the office's desktop rail never appears around the phone app.
