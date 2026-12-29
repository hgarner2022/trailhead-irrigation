# Office bug hunt, December 29, 2026

The live office admin walked the way the owner uses it, on the throwaway end-to-end office (pretend Stripe, practice mode on, nothing sent, no live data), at 1280 and 375 wide, as an admin and as a technician. In Settings, Repair was renamed "Sprinkler fix" at $160, Core aeration was turned off and a new service "Drip check" at $80 was added, to see which pickers follow.

Every "Fixed" row was pressed and seen, then fixed on branch `claude/office-bug-hunt-b450a1` with a test that failed before the fix. It was then combined with pull request 458 on `office-bug-fixes`.

## Fixed

| # | Severity | What was pressed | What happened | What should happen | Cause |
|---|---|---|---|---|---|
| 1 | High | A customer's page, New quote (More, or the Quotes card) | Nothing: the page bounced straight back to the customer | The New quote sheet with that customer | `?new=1&customer=` was read as the old "open this customer" address in two places: `src/lib/admin/legacy-customer.ts:7`, `src/lib/admin/record-url.ts:25` |
| 2 | High | Settings, type in one box then another, press Save | The press was lost and nothing said so. Leaving the box added a line to the bar, the bar grew and Save slid from under the mouse | One press saves, the last box included | `src/components/blocks/SaveBar.tsx` |
| 3 | High | Settings, People, Remove a person who has visits booked | Their visits vanished from the Schedule's Week, Day and Month, though the dialog says they keep their day. Only the List still had them | A column under their name until each visit is moved or done; they cannot be given new visits | `src/lib/admin/schedule-live.ts` left out any visit whose person is off the schedule |
| 4 | High | A job page, Refund on a $195 check taken for the whole job | "Refund $145?", then "Payment not found" | Refund $195 | A visit's share of the payment was sent as if it were the payment: `_screens/visit-collect-model.ts` `refundOf` |
| 5 | High | An approved $300 quote, Open job, New visit | The job became $445: the visit added the service's own price on top of the quote | $300. The first visit does the quoted work | `src/api/v1/visits/office.ts`, `src/lib/jobs/write-lines.ts` |
| 6 | High | Add a line on a job with one visit, then Collect | "Collect $145" beside "$195 unpaid"; the card button said $195 and would have charged $145 | $195 everywhere | The new line was tied to no visit: `src/lib/jobs/write-lines.ts` `addJobLine`, `job-panel-model.ts` `jobCollect` |
| 7 | High | A website contact form with "200 Spruce Ct, Lafayette, CO 80026" | The town read "Not given" and the property was made in Erie | Lafayette | One typed line was never split: `src/api/v1/requests/create.ts`, now `src/lib/places/typed-address.ts` |
| 8 | High | New job for a customer whose yard has 12 zones, Spring turn-on | The zones box said 8 and the price $145 | 12 zones, $185 | `_screens/NewJobService.tsx`, `NewJob.tsx` never read the yard's zones in the office |
| 9 | Medium | Request, Send a quote for a 12-zone yard | $145, and the quote was called "Spring turn-on & system check, up to 12 zones" | $185, "Spring turn-on & system check" | `src/api/v1/requests/convert.ts` |
| 10 | Medium | Settings, People: remove someone, later add them again with the same email | Refused for good ("That email already belongs to ..."), with no way back | They come back, with their history | `src/api/v1/people/handlers.ts` `createPerson` |
| 11 | Medium | Approve a quote whose waiting job had been canceled | The work landed on the canceled job | A new job | `src/api/v1/quotes/approve.ts` `openJobOf` |
| 12 | Medium | Edit a job, cancel its only line | The job read Canceled while its visit was still on the Schedule, and no button worked | It reads Needs a quote and can be priced again | `src/lib/jobs/stage.ts` |
| 13 | Medium | Cancel the job of an approved quote after refunding its deposit | The job lost its name ("Other") and its Billing said "Nothing was billed." | "Christmas lights", "Refunded" with both payment rows | `_screens/jobs-model.ts` `jobTitle`, `job-page-model.ts` `billingOf` |
| 14 | Medium | Create job on a request; a job's New visit; a job's Add a line | A service added in Settings was missing, a renamed one kept its old name, New visit left out Water efficiency, Christmas lights and Rachio, and the lists repeated a service once per zone size | Every service in use, once, by its Settings name, priced for the yard | `src/lib/admin/requests-quotes.ts` `jobChoicesOf`, `_screens/JobDialogs.tsx`, `JobLinesSection.tsx` |
| 15 | Medium | Book a "Drip check" | The Schedule, its list, Home and the visit called it "Other" | "Drip check" | `src/lib/admin/visit-defaults.ts` had a name per kind only |
| 16 | Medium | Reports, Products and services | Water efficiency and added services were all "Other" | Each by its name | `src/lib/reports/work-facts.ts` |
| 17 | Medium | Take $200 on a visit with two unpriced lines | The job became $400: the amount was written on both lines | $200 | `src/lib/jobs/write-lines.ts` `setVisitLinePrice` |
| 18 | Medium | Search (Cmd+K), type "(303) 555-0148", as the app itself writes it | Nothing found | The customer | `_screens/record-search.ts` |
| 19 | Low | Sell a Season Pass with no days, open its job | The fall blowout came first and led the page, before the spring turn-on | In the order they come | `_screens/job-panel-model.ts` `jobFacts` |
| 20 | Low | Add a line from a service | The line carried "up to 12 zones" in its name and the smallest yard's price | The service's name, the yard's price | `src/api/v1/lines/handlers.ts` |
| 21 | Low | Jobs, filter by a service renamed in Settings | Its older jobs moved to "Other". The live page never loaded which service a line was sold from | They stay under the service | `src/lib/admin/live.ts`, `_screens/jobs-model.ts` `jobService` |
| 22 | Medium | As a technician, open one of their customers | The history showed quotes other people made, with their dollar amounts | A technician sees only the quotes they made (`docs/ROLES.md`) | `src/api/v1/events/queries.ts` `loadEvents` |
| 23 | Medium | Cancel a customer's Season Pass, then More on their page | Sell a Season Pass was gone for good | It is offered again; the API already allowed it | `_screens/design/CustomerPage.tsx` read a canceled pass as held |
| 24 | Low | Answer a customer in Messages | The text just sent read "Queued" for up to 30 seconds, whatever had become of it | The thread is read again after a second or so until the text has gone or been refused | `_screens/MessagesPanel.tsx` read it once, before the queue ran |

## Not fixed: the owner decides

These need a new control, new words or a rule only the owner can set.

| # | Severity | What was pressed | What happens | What it needs | Where |
|---|---|---|---|---|---|
| A | High | Any customer, Property, Edit | There is no address box anywhere in the office. A wrong street can never be corrected, and a job made from a request with no address says "Address needed" for good. The customer would read it too: the quote text says "Your quote for Fall blowout at Address needed is ready: $95." | An address in the Property card's Edit, and no message with that placeholder in it | `src/api/v1/customers/schemas.ts` `propertyInput` (`properties.update` takes no address), `_screens/PropertyFields.tsx`, `src/api/v1/jobs/handlers.ts:20` |
| B | High | Settings, Billing, turn on Collect Colorado sales tax after jobs are paid | A paid $145 job with a taxable line turns to "Unpaid, Collect $12". Only lines already marked taxable do this, and no service is taxable today | A rule: tax only work not yet paid or complete when the switch is turned on. **Leave the switch off until this is fixed** | `src/lib/jobs/tax.ts`, read with today's setting by every total |
| C | High | New quote; Change service on a quote; Add a line on a quote | The list is typed in code: "Drip check" (added in Settings) is missing, "Sprinkler repair" keeps its old name, a service turned off would still be offered (read in the code), and New quote ignores the yard's zones ($145 for 12 zones) | The list and price from Settings, as Create job now does. These files belong to the other session, so they were left alone: reuse `officeServices` in `_screens/new-job-model.ts` | `design/requests/request-catalogue.ts` `SERVICE_CHOICES`, `src/api/v1/quotes/handlers.ts` `quotes.create`, `_screens/NewJobQuote.tsx` |

Since this was written, `quote-add-line-design` (pull request 458, merged) did most of C: Add a line on a quote and a job, and Change on a quote's own service line, read Settings, and New quote prices for the yard's zones. New quote's own picker still uses the typed list.

| # | Severity | What was pressed | What happens | What it needs | Where |
|---|---|---|---|---|---|
| D | Medium | A customer with two properties | Their page shows only the first, New job from that page cannot choose the second, and there is no way to add one | A list of properties on the page | `_screens/customer-page-model.ts:218` |
| E | Medium | The booking form after renaming a service in Settings | The price follows ($160 an hour), the name does not ("Sprinkler repair") | Whether the form should use the Settings name | `src/lib/booking/services.ts` `PRESENTATION` |
| F | Medium | A website contact form | It sends names the catalogue does not have ("Winterization", "Spring Activation and System Check", "Full Irrigation Installs", "Other"), so Create job starts with nothing chosen and Send a quote with no price | Which service each choice means | `src/app/(site)/contact/contact-client.tsx:149` |
| G | Medium | Sell a pass to a customer who already has one, for a second property | Refused: one pass per customer per season. The yearly carry-on follows the same rule | Whether two homes may have two passes | `src/api/v1/passes/sell.ts:77`, `src/lib/pass/server/carry-on.ts:52` |
| H | Medium | Edit a job's line while its invoice is out | Allowed, and the job's total then differs from the invoice the customer holds | Refuse it, or say so | `src/api/v1/lines/handlers.ts` |
| I | Low | Cancel job on a job with a payment | "This job has a payment. Refund it first.", but the job page has no Refund while the job has no visit. It is on the customer's page | Refund under More there too | `_screens/job-footer-model.ts` |
| J | Low | Archive a quote the customer declined | It reads "Archived: No answer" and no longer says the customer declined. An archived quote has no way back | Keep "Declined", offer Unarchive | `src/lib/quotes/rules.ts`, the quote page (the other session's files) |
| K | Low | Archive a customer who owes money and has no invoice | "The invoice stays open and shows on Reports.", when there is no invoice | Other words | the Archive dialog in `_screens/design/CustomerPage.tsx` |
| L | Low | Send an invoice to a customer with no phone and no email | The choice says "Texts a pay link"; only the last line says it cannot be sent | Other words | `src/components/blocks/CollectPayment.tsx` |
| M | Low | Settings, People, Hours at 1280 | "9:00 ..." with am or pm cut off | A wider box | `src/components/blocks/TimeField.tsx` |
| N | Low | On a phone: Schedule's Month button, the Settings list | "Month" touches the edge of its button; the list fades out at the right as if it scrolled | A small layout fix | the Schedule header, `SettingsScreen.tsx` |
| O | Low | Sell a pass to a 4-zone yard | The yard is saved as 6 zones, the smallest the form offers. The price is the same. No yard over 16 zones can be saved at all | Whether bigger yards exist | `src/lib/season-pass.ts` `MIN_ZONES`, `MAX_ZONES` |
| P | Low | Words that differ between screens | A canceled invoice is "voided" in the history; a payment is by "Trailhead" on the job and by "Ryan" on the customer; a job made by approving a quote says "booked online" | One word each | `src/lib/events/words.ts`, `_screens/job-page-model.ts` `paymentRows` |

## Known and seen again

After some presses the page can keep its old state for a few seconds (the data is saved). It is already written down in `CLAUDE.md` as known, and was seen here once after Record payment.

## Walked and fine

Request to quote to approval to job to visit to invoice to payment to refund; revise, decline, replace, archive; a deposit by check and its refund; Undo complete; cancel of a job, an invoice and a pass; archive and unarchive a customer; a customer with no phone and no email; Schedule in its four views, the visit card, Edit, a clash ("Move anyway?"), Unscheduled; the five reports agreeing with the lists; every Settings tab; every page at 375 (none scrolls sideways); a technician kept to their own customers, jobs and visits, sent Home from Requests, Reports and Settings, taking a cash payment.

New job, the booking form's prices, the Schedule and the reports follow Settings when a price changes or a service is added or turned off.

## Not walked

Photos (the test office has no photo store); a card typed into Stripe's own page (the automated end-to-end walks cover the pretend one); texts coming in (no message arrived during the walk); API keys; dragging a visit by hand; deleting a customer.

## Checks run

Types, lint and the design gate pass. 6,391 unit tests, 2,645 story tests and the gate's own tests passed; one unit test was added after that with fix 24, and it passes with its file. All 80 end-to-end walks pass on the final code; before this work one of them failed (the Messages one, fix 24).
