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
- `act()` (`src/app/(admin)/admin/(shell)/act.ts`) no longer turns a tech away: the action runs and the API answers. The one action that
  works on the database without a handler (retry the queue) checks the role itself (`adminOnly`).
- The admin pages no longer pass `readOnly` for a tech. Settings and Reports send a tech Home.

## Every handler

99 handlers in `src/api/v1/index.ts`: 34 denied, 5 open, 6 filtered, 54 checked record by record. "Sweep" is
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
| `bookings.cancel` | POST `write` | No | Refused: the legacy alias of `jobs.cancel`, which a tech uses instead. | `keeps the admin-only calls closed to a tech`; sweep |
| `bookings.create` | POST `write` | No | Refused (not implemented; the checkout's). | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.consents.list` | GET `read` | Yes, own records | `id` as a customer: checked by `callApi` before the handler runs. | `reads and edits their customer and its property`; sweep |
| `customers.consents.record` | POST `write` | Yes, own records | `id` as a customer: checked by `callApi` before the handler runs. | `reads and edits their customer and its property`; sweep |
| `customers.create` | POST `write` | Yes, own rows | Makes a new record; `admitCreated`, then the `customer.edited` (created) event names the tech. | `reads and edits their customer and its property`; sweep |
| `customers.get` | GET `read` | Yes, own records | `id` as a customer: checked by `callApi` before the handler runs. | `reads and edits their customer and its property`; sweep |
| `customers.list` | GET `read` | Yes, own rows | `inScope` on the customer, its properties, passes and next visit. | `reads and edits their customer and its property`; sweep |
| `customers.me` | GET `read` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.startCardUpdate` | POST `write` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `customers.update` | PATCH `write` | Yes, own records | `id` as a customer: checked by `callApi` before the handler runs. | `reads and edits their customer and its property`; sweep |
| `customers.updateSelf` | PATCH `write` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `events.list` | GET `read` | Yes, own records | Each filter id checked; rows through `rowInScope`. A colleague's email reads as their name. | `edits, moves, confirms and notes their visit`; sweep |
| `events.note` | POST `read` | Yes, own records | `about` + `aboutId`: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; sweep |
| `invoices.cancel` | POST `admin` | Yes, own records | Invoice resolved to its job. Scope `admin` for a key; a tech is admitted by this policy. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.get` | GET `read` | Yes, own records | `id` as a invoice: checked by `callApi` before the handler runs. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.list` | GET `read` | Yes, own records | Filter ids checked; rows through `inScope` on the job. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.payView` | GET `read` | Yes, own records | `id` as a invoice: checked by `callApi` before the handler runs. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.remind` | POST `write` | Yes, own records | `id` as a invoice: checked by `callApi` before the handler runs. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `invoices.send` | POST `collect` | Yes, own records | `jobId` as a job: checked by `callApi` before the handler runs. | `books a visit for a new customer` (invoice sent, reminded, voided); sweep |
| `jobs.cancel` | POST `write` | Yes, own records | Job checked. Cancels every open visit of the job, a colleague's on the same job too. | `books a job for a customer they see`; sweep |
| `jobs.create` | POST `write` | Yes, own records | `customerId` and `propertyId` checked; an email on file with a customer they do not see is a `conflict` and opens nothing; `admitCreated`, then `job.sold` / `job.requested` names the tech. | `books a job for a customer they see`; sweep |
| `jobs.get` | GET `read` | Yes, own records | `id` as a job: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `jobs.list` | GET `read` | Yes, own records | `customerId` as a customer: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `lines.add` | POST `write` | Yes, own records | `jobId` as a job: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `lines.cancel` | DELETE `write` | Yes, own records | `id` as a line: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `lines.update` | PATCH `write` | Yes, own records | `id` as a line: checked by `callApi` before the handler runs. | `books a job for a customer they see`; sweep |
| `messages.list` | GET `read` | Yes, own records | Filter ids checked; rows through `inScope` on the visit. | `reads their pass and changes it`; sweep |
| `messages.refreshDelivery` | POST `write` | Yes, own rows | Asks Twilio about the newest texts; the answer is cut to the texts of the tech's own visits. | `reads their pass and changes it`; sweep |
| `messages.send` | POST `collect` | Yes, own records | `customerId` as a customer, `visitId` as a visit: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `mirror.upsert` | POST `write` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `organization.get` | GET `read` | No | Refused: the Jobber connection and sync state. | `keeps the admin-only calls closed to a tech`; sweep |
| `passes.activate` | POST `write` | No | Refused: the public checkout's call. | `keeps the admin-only calls closed to a tech`; sweep |
| `passes.addInspection` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.cancel` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.consent` | POST `write` | No | Refused: the public checkout's call. | `keeps the admin-only calls closed to a tech`; sweep |
| `passes.create` | POST `write` | No | Refused: the public checkout's call; a tech sells with `passes.sell`. | `keeps the admin-only calls closed to a tech`; sweep |
| `passes.get` | GET `read` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.list` | GET `read` | Yes, own rows | `passScope` (`inScope` on the job). | `reads their pass and changes it`; sweep |
| `passes.resendConfirmation` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.sell` | POST `write` | Yes, own records | `customerId` and `propertyId` checked; `admitCreated`, then `job.sold` names the tech. The scheduler may give the visits to anyone. | `reads their pass and changes it`; sweep |
| `passes.sendCardUpdateLink` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.skipVisit` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.startCardUpdate` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `passes.updatePreference` | POST `write` | Yes, own records | `id` as a pass: checked by `callApi` before the handler runs. | `reads their pass and changes it`; sweep |
| `payments.chargeCard` | POST `collect` | Yes, own records | `visitId` as a visit: checked by `callApi` before the handler runs. | `takes the money and gives it back`; sweep |
| `payments.list` | GET `read` | Yes, own records | Filter ids checked; rows through `rowInScope` (a payment on a colleague's visit of the same job stays out). | `takes the money and gives it back`; sweep |
| `payments.receipt` | GET `read` | Yes, own records | `id` as a payment: checked by `callApi` before the handler runs. | `takes the money and gives it back`; sweep |
| `payments.record` | POST `collect` | Yes, own records | `jobId` as a job, `visitId` as a visit: checked by `callApi` before the handler runs. | `takes the money and gives it back`; sweep |
| `payments.refund` | POST `admin` | Yes, own records | Payment resolved to its visit and job (`seesRow`). Scope `admin` for a key; a tech is admitted by this policy. | `takes the money and gives it back`; sweep |
| `people.create` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `people.deactivate` | DELETE `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `people.list` | GET `read` | Yes, own rows | Only the people whose schedules they may open (`canSeePerson`: themselves). | `edits, moves, confirms and notes their visit`; sweep |
| `people.update` | PATCH `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `photos.add` | POST `read` | Yes, own records | Visit checked, then `assertCanAdd`: only a visit whose person is them (`access.ts`). | `reads their pass and changes it`; sweep |
| `photos.list` | GET `read` | Yes, own records | Visit checked, then `assertCanRead`: only a visit whose person is them (`access.ts`). | `reads their pass and changes it`; sweep |
| `photos.listForJob` | GET `read` | Yes, own records | Job checked; of its visits only the ones whose person is them. | `reads their pass and changes it`; sweep |
| `photos.remove` | DELETE `read` | Yes, own records | Photo resolved to its visit; then `mayRemove`: only a photo they added. | `reads their pass and changes it`; sweep |
| `photos.update` | PATCH `write` | No | Refused: showing a photo to the customer stays the office's (`access.ts`). | `keeps the admin-only calls closed to a tech`; sweep |
| `properties.update` | PATCH `write` | Yes, own records | `id` as a property: checked by `callApi` before the handler runs. | `reads and edits their customer and its property`; sweep |
| `properties.updateSelf` | PATCH `write` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `schedule.day` | GET `read` | Yes, own records | `inScope` on the visit; a person filter must be themselves. | `edits, moves, confirms and notes their visit`; sweep |
| `schedule.offerDays` | GET `read` | Yes | Open days for a visit that does not exist yet, the same answer the public checkout gets. | sweep (answer holds nothing of a colleague's) |
| `schedule.run` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `schedule.slots` | GET `read` | Yes | Open days and start times, the same answer the public checkout gets. | sweep (answer holds nothing of a colleague's) |
| `schedule.week` | GET `read` | Yes, own rows | `inScope` on the visits and the tray; `people` is cut to themselves. | `edits, moves, confirms and notes their visit`; sweep |
| `services.create` | POST `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `services.deactivate` | DELETE `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `services.list` | GET `read` | Yes | Reference data: no customer record is named or returned. | sweep (answer holds nothing of a colleague's) |
| `services.update` | PATCH `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `settings.changes.list` | GET `read` | No | Refused: the change log names who changed what. | `keeps the admin-only calls closed to a tech`; sweep |
| `settings.get` | GET `read` | Yes | Read only. The screens price, tax and place from it (windows, billing, templates); it holds no key or secret. Writing is denied. | sweep (answer holds nothing of a colleague's) |
| `settings.update` | PATCH `admin` | No | Refused before the input is read: `forbidden`, "This is for an admin". | `keeps the admin-only calls closed to a tech`; sweep |
| `visits.areaDays` | GET `read` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.cancel` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.cancelSelf` | POST `write` | No | Refused: a customer's own call. | `keeps the admin-only calls closed to a tech`; sweep |
| `visits.confirm` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.create` | POST `write` | Yes, own records | `jobId`, `customerId`, `propertyId` and the person checked; no person named lands on their own day; `admitCreated`, then `job.sold` names the tech. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.get` | GET `read` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.linkRequest` | POST `write` | No | Refused: the Jobber routine's call. | `keeps the admin-only calls closed to a tech`; sweep |
| `visits.list` | GET `read` | Yes, own records | `inScope` on the visit; a person or pass filter must be their own. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.markClosed` | POST `collect` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.markNotDone` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.move` | POST `write` | Yes, own records | Visit checked; the person must be themselves (`canSeePerson` again in `assignee`). | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
| `visits.pick` | POST `write` | Yes, own records | `id` as a visit: checked by `callApi` before the handler runs. | `edits, moves, confirms and notes their visit`; `books a visit for a new customer`; sweep |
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

## Open, for Hannah

1. **Find a customer.** `docs/ROLES.md` says a tech can "search to find or add a customer". Adding works. Finding a customer the tech has
   never served is NOT opened: `customers.list` searches only their own, and `jobs.create` answers "A customer with that email is already
   on file. Ask the office to book this one." Opening it would hand any tech any customer's address and gate code by booking a job on them.
   Decide what a search hit shows (name and town only?) and whether a tech may book on it.
2. **Not done and Cancel take the visit off the tech.** Both clear the person, so the visit leaves their view (it goes to the office's
   Unscheduled list) unless they made the job.
3. **Cancel job cancels a colleague's visit** when both have a visit on the same job.
4. **Booking for a customer they see can reach another of that customer's properties** (the job's default property, or an address match).
5. **Messages with no visit** (an invoice text, a note sent from the customer) are not in a tech's Messages list, as before.
6. **The nav still shows Settings and Reports** to a tech; the pages send them Home. Hiding the items is an `AdminShell` change, left
   alone here because the field prototype is being edited in the same files.
7. **Show to customer** is drawn for a tech and refused by the API ("This is for an admin"), since `photos.update` stays the office's.
8. **Quotes** have no API yet (`jobs.create` with `needsQuote` is the only one). When they get handlers, each needs a `tech` policy or a tech is refused.
