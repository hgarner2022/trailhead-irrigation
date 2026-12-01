# Roles

Two roles, **Admin** and **Tech** (Hannah, Dec 1 2026). Owner and admin behaved the same, so Ryan is an Admin. The same table is drawn on the Design system's Admin page ("Roles"), from `src/lib/roles-table.ts`.

| What | Admin | Tech |
|---|---|---|
| Schedule and My week | Every person's schedule | Their own visits, day and week only |
| Book jobs, send quotes, add customers | Yes | Yes |
| Collect payment, send invoices | Yes | Yes |
| Notes, photos, checklists | Yes | Yes |
| Gate code and access notes | Every property | Their own visits |
| Refund a payment, cancel a job, change a price | Yes | No for now (your call) |
| Reports | Yes | No for now (your call) |
| Settings, People, API keys | Yes | No |

## Open decisions (Hannah's call)

- May a tech refund a payment, cancel a job or change a price? Until she decides, today's behaviour stays: no.
- Does a tech see Reports? Until she decides: no.

## How the code reads a role

- `src/lib/roles.ts`: `normalizeRole()` reads the stored value (a legacy `owner` or `manager` is an admin), `isAdminRole()`, and `schedulePeopleFor(viewer, allPeople)`, the people whose schedules the viewer may open (tech: themselves; admin: everyone). The tech's visible visits (`src/api/v1/visible.ts`), the Schedule pickers and the walkthrough personas ask it; nothing checks a role to narrow a schedule.
- Later: a tech lead is a tech whose list includes their team; no new role needed. Only `schedulePeopleFor` changes.
- The last active admin cannot step down or be removed ("Keep at least one admin.").
- The API (`people.create/update`) still accepts `owner` for one season and stores `admin`; it answers `admin` or `tech` only.

## Real build, migrations and changes not made here

The prototype writes no migration (pushed branches share the production database).

1. Migrate `person.role`: `update person set role = 'admin' where role = 'owner'`, then drop `owner` from the `person_role` enum (`src/db/schema.ts`). Until then the live row's `owner` is read as admin everywhere.
2. Remove the `owner` and `manager` values from `AdminRole` (`src/lib/auth/allow.ts`) and `ROLE_SCOPES` (`src/lib/auth/principal.ts`), and the API's `owner` input.
3. Give a tech the write actions they now have (book jobs, send quotes, add customers, notes, photos, checklists) without Refund, cancel job or price edits: today a tech holds only `read` and `collect`, so those need a finer scope than `write`.
4. Gate code only on a tech's own visits is already true (`gateYard`); checklists wait on their own feature.
5. `queueStaffMessage` and `queueStaffText` select `role in ('owner', 'admin')`; after migration 1, `role = 'admin'`.
6. Seed (`src/db/seed.ts`) now inserts admins; `scripts/anonymise-snapshot.mjs` writes `admin`.
