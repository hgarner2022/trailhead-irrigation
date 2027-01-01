# Database

Postgres on Neon, Drizzle ORM. The schema is `src/db/schema.ts`; migrations are SQL in `drizzle/` and are committed.

## Apply the migrations (Neon)

The deploy does it. `npm run build` runs `scripts/db-migrate-on-build.mjs` first, which applies `drizzle/*.sql` to the database the build is allowed to use. On a production build that is `DATABASE_URL` (empty on a laptop, where the step skips). `src/db/migration-order.test.ts` fails a pull request whose migration is dated before one already on `main`, because drizzle would skip it without an error. When `SEED_ADMINS` is also set, the seed runs after the migrations; both are idempotent, so every deploy may run them. Neon's variables are marked Sensitive in Vercel, so `npx vercel env pull` writes them empty: that is why the build, not a laptop, applies migrations.

## Previews never use the live database (Jan 1 2027)

One rule, `databaseUrlOf` (`src/db/url.ts` for the app, `scripts/db-url.mjs` for the build scripts; `src/db/url.test.ts` holds the two equal):

- **Production on Vercel** reads `DATABASE_URL`, the live database.
- **Every other deployment on Vercel** (a pull request's preview) reads `PREVIEW_DATABASE_URL` and nothing else. While it is unset the preview has NO database: the marketing pages draw with their typed defaults and a page that needs data fails. It never falls back to `DATABASE_URL`, whatever that holds in the Preview environment.
- **Off Vercel** (a laptop, CI, the end-to-end stack) it is `DATABASE_URL`, as before.

`PREVIEW_DATABASE_URL` is a separate Neon project connected to the Preview environment only, with the variable prefix `PREVIEW_` (so it holds made-up data and no customer's). Every preview shares it. A preview build migrates and seeds it; a failure there is printed and the build goes on, so two branches that disagree about the test schema never block a pull request (reset the test database in Neon when it drifts). `MIGRATE_ON_PREVIEW` is gone: it migrated whatever `DATABASE_URL` held. The rule rests on Vercel's own `VERCEL` and `VERCEL_ENV` variables being exposed to the build and the functions (Project Settings, Environment Variables, "Automatically expose System Environment Variables", on by default): do not turn that off.

### By hand, if ever needed

Nothing in the repo runs migrations by itself, and tests never touch Neon (they use an in-memory PGlite from `testDb()` in `src/db/test-db.ts`).

```bash
npx vercel env pull .env.local     # writes DATABASE_URL (git-ignored)
npm run db:migrate                 # applies drizzle/*.sql to that database
```

Run it against the development branch first. Seed a new database with `SEED_ADMINS=you@example.com npm run db:seed` (add `SEED_FIXTURE_PASSES=yes` on the development branch only).

## Changing the schema

Edit `src/db/schema.ts`, run `npm run db:generate`, review and commit the new SQL. Triggers and other SQL Drizzle cannot express go in a `npm run db:generate -- --custom --name=<what>` migration (see `0001_consent_append_only.sql`, which makes `consent` append-only).

## Rules

- `import "server-only"` at the top of every file that touches the database; the seed and `scripts/db-seed.ts` are the exceptions (tsx cannot load it) and take their handle as an argument.
- Every table has `organization_id`; money is whole dollars; timestamps are `timestamptz`; `date` columns are Mountain-time calendar days (YYYY-MM-DD strings).
- Jobber is read-only for the app: the `jobber_*` id columns on `customer`, `property`, `visit` and `service` are nullable and are filled by the read-only mirror or never. The `jobber_*` mirror tables are only ever written by the sync.
- Services and prices come from `src/lib/services.ts`, which reads the site's own price modules. Aligning the Jobber catalogue to them is a write to Jobber and is left undone (no Jobber writes); Hannah or Ryan edits the catalogue by hand if wanted.

## Jobber read-only (Phase 6)

Two ways in, neither writes to Jobber. Each person's `calendar_feed_url` (their Jobber calendar subscription) is read by both daily crons (`docs/CRONS.md`), when it is saved in Settings, and before an offer when the last good read is older than `settings.jobberCalendar.refreshMinutes` (30 until saved), into busy blocks in `jobber_visit` (`is_block`, id `feed:<personId>:<uid>`, one row per occurrence of an item that repeats), which the offer rule offers nothing in. The rest of the mirror is filled by the scheduled Claude routine through `mirror.upsert`; see `docs/jobber-routine.md`. Geocoding is one Nominatim lookup per property, cached on the row (`GEOCODE_CONTACT`).

## Stripe (Phase 7)

Cents exist only inside `src/lib/stripe/`; the database holds whole dollars. `customer.stripe_customer_id`, `stripe_payment_method_id` and the `card_*` columns hold the card; `charge` holds one row per attempt (`visit_id` + `attempt`, Stripe's idempotency key is `visit-<id>-<attempt>`). A failed charge sets `customer.card_failed_at`, which is what Home's `charge-failed` attention row reads; a new card clears it and queues one `pass-charge` retry per failed visit. Receipts, `card-failed` and `card-expiring` are `message_log` rows with status `queued`; the messaging layer (Phase 12) sends them. Webhook events enter the queue as `stripe-webhook` items keyed on the Stripe event id.
