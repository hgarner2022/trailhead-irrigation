# Roles

Two roles, **Admin** and **Tech** (Hannah, Dec 1 2026). Owner and admin behaved the same, so Ryan is an Admin. The same table is drawn on the Design system's Admin page ("Roles"), from `src/lib/roles-table.ts`.

| What | Admin | Tech |
|---|---|---|
| Schedule and My week | Every person's schedule | Their own visits, day and week only |
| Book jobs, send quotes, add customers | Yes | Yes |
| Collect payment, send invoices, refund | Yes | Yes |
| Cancel a visit or a job, change a price or a line | Yes | Yes |
| Notes, photos, checklists | Yes | Yes |
| Time off (days off and blocked hours) | Anyone's, from the person's name on the Schedule or Settings, People; answers a tech's request with Approve or Decline | Asks for their own, from Profile or their own name at the top of their column on the Schedule: a request, which blocks nothing until an admin approves it (Dec 29 2026); never a colleague's (the API answers not found, and a colleague's name and band are not pressable). Settings stays admin-only |
| Their own photo (staff only, never shown to a customer) | Anyone's, from the person's page in Settings, People; their own from Profile | Their own, from Profile |
| Gate code and access notes | Every property | Their own visits |
| Archive a customer, mark Do not service, change Contact by (Dec 16 2026) | Yes | No: reads the Archived banner, the Do not service mark and Contact by on their own customer, changes none (`customers.archive`, `unarchive`, `setDoNotService`, `setContactBy` are `tech: "deny"`) |
| Record a customer's answer about tips and offers by email (Dec 17 2026) | Yes | No: reads the Consent card as facts, no switch (`customers.setEmailMarketing` is `tech: "deny"`) |
| Delete a customer who has nothing yet: no job, visit, quote, payment, invoice, message, consent or card (Dec 17 2026) | Yes | No (`customers.delete` is `tech: "deny"`; the page offers it only to the office) |
| Reports and revenue | Yes | No |
| Settings, People and roles, API keys | Yes | No |

A tech does every action an admin does (Hannah, Dec 1 2026: "they can do it all"). The only differences: a tech sees only their own schedule (`schedulePeopleFor`), and Settings, People and roles, API keys and Reports/revenue are admin-only.

## Decided (Dec 1 2026)

A tech sees only the customers and jobs tied to their own visits, plus search to find or add a customer. The field app and the office phone are one shell: the same bar with My day in Home's place for a person who takes visits, the same pages. The only differences are the schedule and the admin-only Settings, People, API keys and Reports. In code `visitBar` already gives a tech an admin's bar, and since Dec 2 2026 the API does too: a tech holds the `write` scope, every handler says what a tech may do with it, and `callApi` checks every record a tech's call names against what they see (`src/api/v1/visible.ts`). The table of every handler, the tests and the open questions (finding a customer the tech has never served is not opened yet) are in `docs/plans/2026-12-02-tech-scope.md`.

**In the phone app (Dec 2 2026, prototype; Hannah: "Reports and Settings and all that can live in the desktop version").** Reports and Settings are in the app for NOBODY, admin included: in the app, nobody; on the desktop, admin only (`FIELD_WITHOUT` in `admin-nav.ts`; the office web admin is unchanged and still hides them from a tech with `ADMIN_ONLY`). The app's bar (decided Dec 2 2026): a tech has Schedule and Inbox; an admin has Schedule, Inbox, Search and More, and "+". More (an admin's) holds Customers, Requests, Quotes, Jobs, Invoices, Notifications, who is signed in and Sign out. Open question: with two places a tech has no "+" and no search in the app, while the table above says a tech books jobs, sends quotes and adds customers (`docs/plans/2026-12-01-field-flows.md`, "What the decided bar leaves open"). A tech's Customers, Jobs and Invoices lists, their quotes, their conversations in Messages and their search hold only the customers and jobs tied to their own visits (`field/field-search.ts`, `field/quote-access.ts`, `field/messages-model.ts`); search ends with New customer. A tech's push notifications are the ones about their own visits (`field/push-model.ts`). An admin's My day shows the day's money in one line; a tech's does not.

## How the code reads a role

- `src/lib/roles.ts`: `normalizeRole()` reads the stored value (a legacy `owner` or `manager` is an admin), `isAdminRole()`, and `schedulePeopleFor(viewer, allPeople)`, the people whose schedules the viewer may open (tech: themselves; admin: everyone). The tech's visible visits (`src/api/v1/visible.ts`), the Schedule pickers and the walkthrough personas ask it; nothing checks a role to narrow a schedule.
- Later: a tech lead is a tech whose list includes their team; no new role needed. Only `schedulePeopleFor` changes.
- The last active admin cannot step down or be removed ("Keep at least one admin.").
- The API (`people.create/update`) still accepts `owner` for one season and stores `admin`; it answers `admin` or `tech` only.

## Real build, migrations and changes not made here

The prototype writes no migration (pushed branches share the production database).

1. Migrate `person.role`: `update person set role = 'admin' where role = 'owner'`, then drop `owner` from the `person_role` enum (`src/db/schema.ts`). Until then the live row's `owner` is read as admin everywhere.
2. Remove the `owner` and `manager` values from `AdminRole` (`src/lib/auth/allow.ts`) and `ROLE_SCOPES` (`src/lib/auth/principal.ts`), and the API's `owner` input.
3. Done Dec 2 2026 (`docs/plans/2026-12-02-tech-scope.md`): a tech holds `write`, limited to the records they see, with Reports, Settings, People and API keys refused. The live admin pages no longer pass `readOnly` for a tech; Settings and Reports send a tech Home.
4. `queueStaffMessage` and `queueStaffText` select `role in ('owner', 'admin')`; after step 1, `role = 'admin'`.
5. Checklists are live (Dec 11 2026): a tech ticks, notes and photographs the items of their own visits (`checklist.list`, `checklist.update`, a photo with `checklistItemId`); the checklist TEMPLATE is edited in Settings › Services, which stays an admin's, so an empty checklist draws nothing for a tech (the card's empty sentence points to Settings).


Phone app (Dec 2 2026): Reports and Settings are desktop only for everyone. Ryan's Home in the phone app shows today's four money figures (Today, Done, Ahead, Unpaid); the month's Reports stay on the desktop. A tech sees prices and Paid / Unpaid on his own stops, never totals. Tabs: Ryan Home, Schedule, Jobs, Needs action, More; a tech Home, Schedule, Needs action (one Home for both: a tech's is his own visits and counts only).

**Moving visits on the Schedule (Dec 14 2026).** A tech may move and stretch their own visits (and Notify their customer of the move through `visits.notifyMove`, which follows the same rules as their texts); the live Schedule draws every block that is not theirs locked, with no drag and no resize handle. A move that breaks a rule warns and asks "Move anyway?" for admin and tech alike (the API answers 409 `conflict` until `confirm: true`).

**Phone app navigation (Dec 3 2026, Jobber's).** Both roles have the same four tabs, Home, Schedule, Search and Messages, the round "+" at the bottom right, and on Home More (who is signed in, Notifications, Sign out) and the Activity bell. What differs by role: a tech's Home, Schedule, Search, Messages and Activity hold only his own visits, customers, jobs and threads (Activity through the office's `techEvent` rule: no payments, invoices, cards, amounts or emails), his Search chips are Customers and Jobs, and he has no money and no People. Ryan's Search chips are Customers, Requests, Quotes, Jobs and Invoices. See `docs/plans/2026-12-02-field-app-holistic-design.md`, section 2.
