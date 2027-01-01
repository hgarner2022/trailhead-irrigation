# What a tech may do: one check, every handler

Dec 2 2026. The rule is Hannah's (Dec 1 2026, `docs/ROLES.md`): two roles, admin and tech. A tech does every action an admin does, but only
on the records they see. Settings, People and roles, API keys, Reports and other people's schedules are an admin's.

## The rule in code

**What a tech sees** (`loadVisibleScope`, `src/api/v1/visible.ts`; the pure part is `src/lib/auth/visible-visits.ts`):

- the visits assigned to them (the visit's person has their email);
- the jobs, customers and properties of those visits;
- what they made themselves: a job whose first `job.sold` or `job.requested` event names them, with its customer and property, and that
  job's visits while nobody else has them; a customer whose `customer.edited` event with `created` names them, with that customer's properties;
- the people whose schedules they may open (`schedulePeopleFor`: themselves).

"Made themselves" ends when the work is handed on: a job stays theirs while it has no visit, or a visit that is theirs or nobody's, and
a customer the same way. Once every visit belongs to someone else it is no longer theirs. Events from before their person row existed
never count.

**Who the caller is, today** (`currentPrincipal`, `src/lib/auth/current.ts`). The session token is made at sign-in, so every request
re-reads the person (active, role) once: in `callApi` (cached per context, which is per request), `ctxFromSession`, `ctxFromAccount`,
`requireAdmin`, `requireCustomer` and `getLiveAdminData`. A person out of service is `unauthorized` everywhere; an admin made a tech is
a tech on the next call.

A payment, a line, an event and a message follow the visit they are on; one that names no visit follows its job (`seesRow`). So a row on a
colleague's visit of the same job stays out. No migration: "made by me" is read from `event.who`, which every create already writes.

**One layer** (`callApi`, `src/api/core/call.ts`). A tech holds `read`, `collect` and `write` (`ROLE_SCOPES`), but for a tech the scope is not
the gate. Every handler declares `tech` (`src/api/core/handler.ts`):

| Policy | Meaning |
|---|---|
| `"deny"` | Admin-only. Refused with `forbidden` before the input is read. |
| `"open"` | Reference data. No customer record is named or returned. |
| `"filtered"` | A list, or a create that names no existing record. The handler narrows its own rows through `visible.ts`. |
| `{ refs }` | The records the input names. `callApi` runs `assertWithinTechScope` on each BEFORE the handler: outside the scope it answers `not_found`, the same words as a missing record, for a read and for a write. |

A handler with no `tech` is refused to a tech, so a new handler is closed until someone decides. An admin (a legacy `owner` or `manager` reads
as admin through `normalizeRole`), every API key and the system principal never reach this code: their scope is null and nothing changes for them.

**Two locks.** The handlers keep their own checks (`assertSees`, `canSee`, `canSeeRow`, `inScope`, `rowInScope`, `canSeePerson`,
`loadVisit`, `loadPass`, `loadInvoice`, the photo rules). With the central check switched off the sweep below still finds no data returned
and nothing changed (only empty lists where it expects `not_found`).

**What changed for a tech beyond the scope:**

- `canSeeYard` asks the tech's scope first, never the write scope alone (a tech with `write` would otherwise read every gate code).
- `photos/access.ts` asks the tech rule before the write scope. The photo rules are as they were: a tech sees and adds on a visit whose
  person is them, removes their own, and `photos.update` (show to the customer) stays the office's.
- `people.list` and `schedule.week` name only the tech. `AdminData.blocks` holds only their own busy time; the settings change log is not loaded.
- A tech reads the whole story of a record they see, money included, but a colleague's email reads as their name.
- A visit a tech books with a day and no person lands on their own day. Naming a colleague is `not_found`.
- The days a tech gives when selling a Season Pass land on their own schedule too, and a day they are not free moves to their own next open day (Dec 31 2026).
- A tech's open times are worked out over their day alone (`OfferRequest.onlyPersonId`). Filtering the answer is not enough: the rule keeps one person per start time, so a colleague's would hide theirs. Any new offer read for a signed-in person passes `ownPersonId(ctx)`.
- `act()` (`src/app/(admin)/admin/(shell)/act.ts`) no longer turns a tech away: the action runs and the API answers. The one action that
  works on the database without a handler (retry the queue) checks the role itself (`adminOnly`).
- The admin pages no longer pass `readOnly` for a tech. Settings and Reports send a tech Home.

## Every handler

103 handlers in `src/api/v1/index.ts`: 38 denied, 3 open, 8 filtered, 54 checked record by record. "Sweep" is
`the sweep: every handler, as a tech, against a colleague's records` in `src/api/v1/tech-scope.test.ts`; the other names are tests in the same file.

| Handler | Method, scope | Tech allowed? | How visibility is checked | Test |
|---|---|---|---|---|
| `alerts.dismiss` | POST `write` | No | Refused: Home's office rows, which a tech is not shown. | `keeps the admin-only calls closed to a tech`; sweep |
| `apiKeys.create` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `apiKeys.list` | GET `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `apiKeys.revoke` | DELETE `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `areas.create` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `areas.delete` | DELETE `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `areas.list` | GET `read` | Yes | Reference data: no customer record is named or returned. | sweep (answer holds nothing of a colleague's) |
| `areas.update` | PATCH `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.addPhoto` | POST `write` | No | Refused: the booking browser's own second step (a photo through its upload grant); a tech adds a visit photo with `photos.add`. | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.cancel` | POST `write` | No | Refused: the legacy alias of `jobs.cancel`, which a tech uses instead. | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.cardSaved` | POST `write` | No | Refused: the public booking form's card step reading back the card its own setup session saved (Dec 18 2026). | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.create` | POST `write` | No | Refused (not implemented; the checkout's). | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.createPass` | POST `write` | No | Refused: the public booking form's Season Pass sale; a tech sells with `passes.sell`. | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.knownAddress` | POST `read` | No | Refused: the public booking form's repeat-customer address lookup (Dec 17 2026); a tech reads their own customer's property on the visit. | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.knownEmail` | POST `read` | No | Refused: the public booking form's repeat-customer email check (Dec 17 2026). | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.passDays` | GET `read` | No | Refused: the public booking form's calendar for a pass visit; a tech reads open times with `schedule.slots` and `schedule.findTime`. | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.archive` | POST `write` | No | Refused: archiving a customer is the office's (Dec 16 2026). | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.consents.list` | GET `read` | Yes, own records | `id` as a customer: checked by `callApi` before the handler runs. | `reads and edits their customer and its property`; sweep |
| `customers.consents.record` | POST `write` | No | Refused: a customer's consent is the office's to record (Dec 30 2026, `docs/ROLES.md`). | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.create` | POST `write` | Yes, own rows | Makes a new record; `admitCreated`, then the `customer.edited` (created) event names the tech. | `reads and edits their customer and its property`; sweep |
| `customers.get` | GET `read` | Yes, own records | `id` as a customer: checked by `callApi` before the handler runs. | `reads and edits their customer and its property`; sweep |
| `customers.list` | GET `read` | Yes, own rows | `inScope` on the customer, its properties, passes and next visit. | `reads and edits their customer and its property`; sweep |
| `customers.me` | GET `read` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.setContactBy` | POST `write` | No | Refused: how a customer is reached is the office's to change (Dec 16 2026). | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.setDoNotService` | POST `write` | No | Refused: the Do not service mark and its reason are the office's (Dec 16 2026). A tech reads the mark on their own customer. | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.sendCardUpdateLink` | POST `write` | Yes, own records | `id` as a customer: checked by `callApi` before the handler runs. The same card link and email as `passes.sendCardUpdateLink`, for any customer. | `card-link.test.ts`; sweep |
| `customers.startCardUpdate` | POST `write` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.unarchive` | POST `write` | No | Refused: the office's, as `customers.archive` is. | `keeps the admin-only calls closed to a tech`; sweep |
| `requests.delete` | DELETE `write` | No | Refused: a tech has no requests (Dec 31 2026). | sweep |
| `quotes.delete` | DELETE `write` | No | Refused: deleting is the office's (Dec 31 2026). | sweep |
| `customers.delete` | DELETE `write` | No | Refused: deleting a customer with nothing yet is the office's (Dec 17 2026). | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.update` | PATCH `write` | Yes, own records | `id` as a customer: checked by `callApi` before the handler runs. | `reads and edits their customer and its property`; sweep |
| `customers.updateSelf` | PATCH `write` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `consent.setEmailMarketing` | PATCH `write` | No | Refused: a customer's own call (the Tips and offers by email switch in Details). | `keeps the admin-only calls closed to a tech`; sweep |
| `consent.unsubscribe` | POST `write` | No | Refused: only the visitor of a marketing email's signed Unsubscribe link may call it, for that one customer (`own-unsubscribe`). | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.setEmailMarketing` | POST `write` | No | Refused: the office recording a customer's answer about tips and offers by email (the Customer page's Consent card); a tech does not change what a customer agreed to. | `keeps the admin-only calls closed to a tech`; sweep |
| `events.list` | GET `read` | Yes, own records | Each filter id checked; rows through `rowInScope`. A colleague's email reads as their name. | `edits, moves, confirms and notes their visit`; sweep |
| `events.note` | POST `read` | Yes, own records | `about` + `aboutId`: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; sweep |
| `invoices.cancel` | POST `admin` | Yes, own records | Invoice resolved to its job. Scope `admin` for a key; a tech is admitted by this policy. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.chargeCard` | POST `collect` | Yes, own records | `id` as a invoice: checked by `callApi` before the handler runs. The card on file pays that one open invoice. | `saved-card.test.ts`; sweep |
| `invoices.get` | GET `read` | Yes, own records | `id` as a invoice: checked by `callApi` before the handler runs. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.list` | GET `read` | Yes, own records | Filter ids checked; rows through `inScope` on the job. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.payView` | GET `read` | Yes, own records | `id` as a invoice: checked by `callApi` before the handler runs. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.payWithSavedCard` | POST `collect` | No | Refused: only the visitor of the invoice's signed pay link may call it (the pay page's one tap). | `keeps the admin-only calls closed to a tech`; sweep |
| `invoices.remind` | POST `write` | Yes, own records | `id` as a invoice: checked by `callApi` before the handler runs. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.resend` | POST `write` | Yes, own records | `id` as a invoice: checked by `callApi` before the handler runs (the `invoices.remind` rule). | `resend.test.ts`; sweep |
| `invoices.send` | POST `collect` | Yes, own records | `jobId` as a job: checked by `callApi` before the handler runs. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `jobs.cancel` | POST `write` | Yes, own records | Job checked. Refused (`not_found`) while a colleague holds a visit it would cancel (`assertNoColleagueVisit`). `notify` and `note` (Dec 26 2026) name no further record: the one message is for the visit the job itself holds. | `books a job for a customer they see`; sweep |
| `jobs.create` | POST `write` | Yes, own records | `customerId` and `propertyId` checked. The yard defaults only to one they see (`ownProperties`); a customer whose yards they do not see is `not_found`. An email on file with a customer they do not see makes a NEW customer, the same answer as a new address. `admitCreated`, then `job.sold` / `job.requested` names the tech. | `books a job for a customer they see`; sweep |
| `jobs.get` | GET `read` | Yes, own records | `id` as a job: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `jobs.list` | GET `read` | Yes, own records | `customerId` as a customer: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `lines.add` | POST `write` | Yes, own records | `jobId` as a job: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `lines.cancel` | DELETE `write` | Yes, own records | `id` as a line: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `lines.update` | PATCH `write` | Yes, own records | `id` as a line: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `messages.list` | GET `read` | Yes, own records | Filter ids checked; rows through `inScope` on the visit. | `reads their pass and changes it`; sweep |
| `messages.refreshDelivery` | POST `write` | Yes, own rows | Asks Twilio only about the texts of the tech's own visits (`only: inScope`), and answers only those. | `reads their pass and changes it`; sweep |
| `messages.send` | POST `collect` | Yes, own records | `customerId` as a customer, `visitId` as a visit: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `mirror.upsert` | POST `write` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `organization.get` | GET `read` | No | Refused: the Jobber connection and sync state. | `keeps the admin-only calls closed to a tech`; sweep |
| `passes.activate` | POST `write` | No | Refused: the public checkout's call. | `keeps the admin-only calls closed to a tech`; sweep |
| `passes.addInspection` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.cancel` | POST `write` | Yes, own records | Pass resolved to its job. Refused (`not_found`) while a colleague holds a visit it would cancel. | `reads their pass and changes it`; sweep |
| `passes.consent` | POST `write` | No | Refused: the public checkout's call. | `keeps the admin-only calls closed to a tech`; sweep |
| `passes.create` | POST `write` | No | Refused: the public checkout's call; a tech sells with `passes.sell`. | `keeps the admin-only calls closed to a tech`; sweep |
| `passes.get` | GET `read` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.inspectionDays` | GET `read` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs; only the tech's own open starts are offered (`ownOffers`). | `reads their pass and changes it`; sweep |
| `passes.list` | GET `read` | Yes, own rows | `passScope` (`inScope` on the job). | `reads their pass and changes it`; sweep |
| `passes.resendConfirmation` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.sell` | POST `write` | Yes, own records | `customerId` and `propertyId` checked; the yard (whose zone count the sale writes) is only one they see; `admitCreated`, then `job.sold` names the tech. | `reads their pass and changes it`; sweep |
| `passes.sendCardUpdateLink` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.skipVisit` | POST `write` | Yes, own records | Pass resolved to its job; the visit skipped must be theirs or nobody's. | `reads their pass and changes it`; sweep |
| `passes.startCardUpdate` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.updatePreference` | POST `write` | Yes, own records | Pass resolved to its job; the visit re-timed must be theirs or nobody's. | `reads their pass and changes it`; sweep |
| `payments.chargeCard` | POST `collect` | Yes, own records | `visitId` as a visit: checked by `callApi` before the handler runs. | `takes the money and gives it back`; sweep |
| `payments.list` | GET `read` | Yes, own records | Filter ids checked; rows through `rowInScope` (a payment on a colleague's visit of the same job stays out). | `takes the money and gives it back`; sweep |
| `payments.receipt` | GET `read` | Yes, own records | `id` as a payment: checked by `callApi` before the handler runs. | `takes the money and gives it back`; sweep |
| `payments.record` | POST `collect` | Yes, own records | `jobId` as a job, `visitId` as a visit: checked by `callApi` before the handler runs. | `takes the money and gives it back`; sweep |
| `payments.refund` | POST `admin` | Yes, own records | Payment resolved to its visit and job (`seesRow`). Scope `admin` for a key; a tech is admitted by this policy. | `takes the money and gives it back`; sweep |
| `people.create` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `people.deactivate` | DELETE `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `people.list` | GET `read` | Yes, own rows | Only the people whose schedules they may open (`canSeePerson`: themselves). | `edits, moves, confirms and notes their visit`; sweep |
| `people.update` | PATCH `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `checklist.list` | GET `read` | Yes, own records | Visit checked, then the photos' `assertCanRead` (a tech: only a visit whose person is them); a customer and the anonymous caller are refused. The first read makes the visit's copy. | `checklist.test`; sweep |
| `checklist.update` | PATCH `collect` | Yes, own records | The item is resolved to its visit (`checklistItem` ref), then the same rule; refused on a canceled visit. | `checklist.test`; sweep |
| `photos.add` | POST `read` | Yes, own records | Visit checked, then `assertCanAdd`: only a visit whose person is them (`access.ts`). | `reads their pass and changes it`; sweep |
| `photos.list` | GET `read` | Yes, own records | Visit checked, then `assertCanRead`: only a visit whose person is them (`access.ts`). | `reads their pass and changes it`; sweep |
| `photos.listForJob` | GET `read` | Yes, own records | Job checked; of its visits only the ones whose person is them. | `reads their pass and changes it`; sweep |
| `photos.remove` | DELETE `read` | Yes, own records | Photo resolved to its visit; then `mayRemove`: only a photo they added. | `reads their pass and changes it`; sweep |
| `photos.update` | PATCH `write` | No | Refused: showing a photo to the customer stays the office's (`access.ts`). | `keeps the admin-only calls closed to a tech`; sweep |
| `properties.update` | PATCH `write` | Yes, own records, not the address | `id` as a property: checked by `callApi` before the handler runs. `address` and `town` are refused ("Only the office can change an address"). | `reads and edits their customer and its property`; sweep |
| `properties.create` | POST `write` | No | Refused: only the office adds a property to a customer. | `keeps the admin-only calls closed to a tech`; sweep |
| `properties.atAddress` | POST `read` | No | Refused: only the office corrects an address, so only it asks who else is there. | `keeps the admin-only calls closed to a tech`; sweep |
| `properties.updateSelf` | PATCH `write` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `requests.addPhoto` | POST `write` | No | Refused: a tech sees no request, so adds no photo to one. | `keeps the admin-only calls closed to a tech`; sweep |
| `quotes.finishDeposit` | POST `admin` | No | Refused: only the visitor of the customer's signed quote link calls it (the return from Stripe's card page). | `keeps the admin-only calls closed to a tech`; sweep |
| `quotes.setDeposit` | PATCH `write` | Yes, own records | `id` as a quote: a quote they did not make answers not found before the handler runs; a Draft only, as its lines are. | `quotes/deposit.test` ("a tech sets one on a quote they made"); sweep |
| `quotes.startDeposit` | POST `admin` | No | Refused: only the visitor of the customer's signed quote link opens the card page for a deposit. | `keeps the admin-only calls closed to a tech`; sweep |
| `requests.createJob` | POST `write` | No | Refused: a tech sees no request (Dec 16 2026); the office makes a job of one. | `keeps the admin-only calls closed to a tech`; sweep |
| `requests.photos` | GET `read` | No | Refused: a tech sees no request, so no request photo; on a job a request's photos are left out of a tech's `photos.listForJob` and `AdminData.photos` too. | `keeps the admin-only calls closed to a tech`; sweep; `request-photos.test` |
| `schedule.check` | POST `read` | Yes, own records | `refs` names the visit, the property and the person: a colleague's answers not found for the whole call. Only reports; writes nothing. | sweep |
| `schedule.findTime` | GET `read` | Yes, own rows | `refs` names the property, the person and the visit; the rows are cut to the tech's own schedule (`canSeePerson`), so no colleague is named and the neighbour line and the conflict words come from the tech's own visits only. Writes nothing. | sweep (the answer holds nothing of a colleague's) |
| `schedule.day` | GET `read` | Yes, own records | `inScope` on the visit; a person filter must be themselves. | `edits, moves, confirms and notes their visit`; sweep |
| `schedule.offerDays` | GET `read` | Yes, own rows | Offered days, cut to the tech's own starts (`ownOffers`); a day with none of theirs is not offered. | sweep (answer holds nothing of a colleague's) |
| `jev.pickDays` | POST `read` | Yes, own records | Behind `APP_JEV`, not in the registry (`docs/JEV.md`). Each `visitIds` entry is checked (`refs`); the days come from `schedule.suggest` and `schedule.check` called as the same tech, so only their own starts. Writes nothing. | `Jev, which is on no list of calls` |
| `jev.pickTime` | POST `read` | Yes, own records | Behind `APP_JEV`, not in the registry. `refs` names the property; the times come from `schedule.findTime` and `schedule.check` called as the same tech, so only their own schedule. Writes nothing. | `Jev, which is on no list of calls` |
| `schedule.suggest` | POST `read` | Yes, own records | Each `visitIds` entry is checked (`refs`: a colleague's visit answers not found for the whole call); the days are cut to the tech's own starts (`ownOffers`). Writes nothing. | sweep |
| `schedule.slots` | GET `read` | Yes, own rows | Open days and starts, cut to the tech's own (`canSeePerson`): no colleague is named. | sweep (answer holds nothing of a colleague's) |
| `schedule.timeOff.add` | POST `write` | Yes, own records, as a request (pending) | `personId` as a `person` ref: a colleague (and a person who does not exist) answers not found before the handler runs; an admin adds anyone's. Adding over visits lists them in `visitsInside` and moves nothing. | `schedule.timeOff` tests; sweep |
| `schedule.timeOff.list` | GET `read` | Yes, own rows | An optional `personId` is a `person` ref; the rows are cut to the tech's own (`canSeePerson`). | `schedule.timeOff` tests; sweep |
| `schedule.timeOff.remove` | DELETE `write` | Yes, own rows | The row's person must be one they may open (`canSeePerson`); a colleague's, a removed row and a missing id all answer not found. | `schedule.timeOff` tests; sweep |
| `schedule.timeOff.requests` | GET `read` | Yes, own rows | An optional `personId` is a `person` ref; the requests are cut to the tech's own (`canSeePerson`). | `time-off` tests; sweep |
| `schedule.timeOff.withdraw` | DELETE `write` | Yes, own requests | The request's person must be one they may open; a colleague's and a missing id answer not found. | `time-off` tests; sweep |
| `schedule.timeOff.decide` | POST `write` | No | An admin answers. | `time-off` tests; sweep |
| `people.me` | GET `read` | Yes, own record | Reads the signed-in person's own row, found by their email; names no record. | `people` tests; sweep |
| `people.updateMe` | PATCH `write` | Yes, own record | Name, phone, start point. A new email is refused for a tech. | `people` tests; sweep |
| `people.setPhoto` | POST `write` | Yes, own record | Their own picture only (`personForPhoto`); a colleague's id answers not found, as a missing person does. | `people/photo` tests; sweep |
| `people.removePhoto` | DELETE `write` | Yes, own record | Their own picture only; a colleague's id answers not found. | `people/photo` tests; sweep |
| `schedule.week` | GET `read` | Yes, own rows | `inScope` on the visits and the tray; `people` is cut to themselves. | `edits, moves, confirms and notes their visit`; sweep |
| `services.create` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `services.deactivate` | DELETE `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `services.delete` | DELETE `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `services.list` | GET `read` | Yes | Reference data: no customer record is named or returned. | sweep (answer holds nothing of a colleague's) |
| `services.update` | PATCH `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `settings.changes.list` | GET `read` | No | Refused: the change log names who changed what. | `keeps the admin-only calls closed to a tech`; sweep |
| `reports.revenue` | GET `read` | No | Refused: Reports is an admin's. A tech's own payments would be a part of the picture, read as the whole. | `keeps the admin-only calls closed to a tech`; sweep |
| `reports.productsAndServices` | GET `read` | No | Refused: Reports is an admin's. A tech's own visits would be a part of the picture, read as the whole. | `keeps the admin-only calls closed to a tech`; sweep |
| `reports.quotes` | GET `read` | No | Refused: Reports is an admin's. A tech sees only the quotes they made and no request. | `keeps the admin-only calls closed to a tech`; sweep |
| `reports.seasonPass` | GET `read` | No | Refused: Reports is an admin's. It names every pass holder and what each has paid. | `keeps the admin-only calls closed to a tech`; sweep |
| `reports.efficiency` | GET `read` | No | Refused: Reports is an admin's. It reads every person's days, hours and driving. | `keeps the admin-only calls closed to a tech`; sweep |
| `settings.get` | GET `read` | Yes | Read only. The screens price, tax and place from it (windows, billing, templates); it holds no key or secret. Writing is denied. | sweep (answer holds nothing of a colleague's) |
| `settings.update` | PATCH `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `visits.areaDays` | GET `read` | Yes, own records | Visit checked; the offers are cut to the tech's own starts (`ownOffers`). | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.cancel` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.cancelSelf` | POST `write` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `visits.confirm` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.create` | POST `write` | Yes, own records | `jobId`, `customerId`, `propertyId` and the person checked; the yard defaults only to one they see; no person named lands on their own day; `admitCreated`, then `job.sold` names the tech. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.get` | GET `read` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.notifyMove` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. Tells the customer of a visit the tech already sees; the same consent gate (STOP, paused) as `messages.send`. | sweep |
| `visits.notifyPreview` | GET `write` | Yes, own records | `id` as a visit: checked by `callApi`. Only reads. | sweep |
| `visits.linkRequest` | POST `write` | No | Refused: the Jobber routine's call. | `keeps the admin-only calls closed to a tech`; sweep |
| `visits.list` | GET `read` | Yes, own records | `inScope` on the visit; a person or pass filter must be their own. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.markClosed` | POST `collect` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.markNotDone` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.move` | POST `write` | Yes, own records | Visit checked; the person must be themselves (`canSeePerson` again in `assignee`). | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.pick` | POST `write` | Yes, own records | Visit checked; the day must be one of the tech's own offered starts, so the visit stays theirs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.requestMove` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.stretch` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.update` | PATCH `write` | Yes, own records | Visit checked; a new person must be themselves. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `webhooks.create` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `webhooks.delete` | DELETE `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `webhooks.list` | GET `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `webhooks.test` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |

Not in the registry, so not in the table: Reports and revenue have no handler (the Reports page reads `AdminData`; the page sends a tech
Home). The crons and queue handlers run as the system principal behind the cron secret, never as a person. The photo file route
(`/api/photos/[id]`) and the upload-token route use the photo rules above.

## Tests

`src/api/v1/tech-scope.test.ts`, two techs, each with one visit:

- every handler declares a policy, and the deny list is exactly the list in the test;
- a tech on their own records: customer, property, visit, schedule, payments and a refund, pass, message, photo;
- what a tech makes is theirs: a customer, a job with lines, a visit for a new customer, an invoice sent, reminded and voided; the other tech gets `not_found` on each;
- the sweep: all 99 handlers with a colleague's ids in every place an id goes. None answers with the colleague's data, none changes a row
  of theirs or of the organization's (a fingerprint of 21 tables before and after each call), a refusal never names the record;
- a missing id and a colleague's id answer in the same words;
- an admin, a legacy owner and each kind of key are unchanged.

Updated for the new rule: `visible.test.ts`, `events/handlers.test.ts`, `payments/charge.test.ts`, `lib/auth/principal.test.ts`, and the admin
`actions`, `page` and `photo-actions` tests.

## Security review, Dec 2 2026: findings and fixes

| | Finding | Fix |
|---|---|---|
| H1 | A role change or deactivation never reached a live session (the principal is set at sign-in), and the scope matched a person with no `active` filter. | `currentPrincipal` re-reads the person on every request (see above); `loadVisibleScope` matches an active person only. Tests: `a session is only as good as the person is today`, `api-ctx.test.ts`, `guard.test.ts`. |
| H2 | Booking on a customer they see fell back to that customer's newest property or an address match, and `admitCreated` then put it in scope; `passes.sell` overwrote its zones. | `ownProperties`: a tech's call defaults and matches only among yards they see; none in scope is `not_found`; a typed address is a new yard. Test: `a customer with two properties`. |
| M1 | `jobs.cancel`, `passes.cancel`, `passes.skipVisit` and `passes.updatePreference` reached a colleague's visit of the same job. | `assertNoColleagueVisit`: refused with `not_found` while a colleague holds an affected visit; the office is not held to it. Test: `two techs on one job`. |
| M2 | "Made by me" never expired and is keyed on the email string. | It ends when every visit is someone else's, and an event from before the person row existed never counts. Tests: `what a tech made stops being theirs`. **Real build:** `event` stores no person id; add `event.person_id` (or `created_by_person_id` on `job` and `customer`) and key on it. |
| M3 | A tech can type any price on their own visit and then charge the card on file. | NOT changed here (see Open 2). |
| L1 | `jobs.create` answered `conflict` only for an email on file with a hidden customer. | No such answer: the tech gets a new customer row, exactly as for a new address. The office merges duplicates. |
| L2 | `schedule.slots` and `schedule.offerDays` named every person and their open starts. | A tech gets only their own starts (`ownOffers`), in `visits.areaDays` and `visits.pick` too. |
| L3 | `messages.refreshDelivery` checked the organization's texts for a tech. | It asks Twilio only about the texts of the tech's own visits. |
| L4 | Missing tests. | Added: two techs on one job, the second property, deactivated and demoted sessions, and `the central check is what refuses` (fails when `assertTechRefs` is stubbed out; the sweep fails too). |

## Open, for Hannah

1. **Find a customer.** `docs/ROLES.md` says a tech can "search to find or add a customer". Adding works. Finding a customer the tech has
   never served is NOT opened: `customers.list` searches only their own, and booking on an email already on file with someone they do not
   see makes a duplicate customer (so the answer never says the address is known). Decide what a search hit shows (name and town only?),
   whether a tech may book on it, and who merges duplicates.
2. **No ceiling on a price a tech types and then charges.** A tech may reprice their own visit (`visits.update`, `lines.*`) and press
   Charge on the card on file. Suggested, not built: a Home row for the office when a tech's charge is above the service's catalogue price
   by more than a set amount, or when a price was changed and charged within the hour; and a hard ceiling per charge in Settings › Billing.
3. **Not done and Cancel take the visit off the tech** (decided, the owner, Dec 31 2026: yes). This holds for a job the tech made too, and a job
   with only canceled, skipped or Not done visits leaves their lists. The office keeps everything; a customer the tech has another visit with stays.
4. **A job or pass shared with a colleague is the office's to cancel**, and so is skipping or re-timing the colleague's visit of it.
5. **Messages with no visit** (an invoice text, a note sent from the customer) are not in a tech's Messages list, as before.
6. **The nav still shows Settings and Reports** to a tech; the pages send them Home. Hiding the items is an `AdminShell` change, left
   alone here because the field prototype is being edited in the same files.
7. **Show to customer** is drawn for a tech and refused by the API ("This is for an admin"), since `photos.update` stays the office's.
8. **Quotes** have no API yet (`jobs.create` with `needsQuote` is the only one). When they get handlers, each needs a `tech` policy or a tech is refused.
9. **A record's history names who held it.** A visit a tech sees again after a colleague had it carries the move in its story (the
   colleague by name and person id, never by email).
10. **A session lives until it expires.** A person out of service is refused on every request, but the token itself is not revoked;
    nothing can be done with it.
