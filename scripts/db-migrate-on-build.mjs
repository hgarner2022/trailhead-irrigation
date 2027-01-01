// Applies the committed migrations before `next build` to the database this
// build is allowed to use (scripts/db-url.mjs), and to no other.
//
// - A PRODUCTION build on Vercel migrates DATABASE_URL, the live database
//   (it is a sensitive variable there, so it cannot be pulled to a laptop;
//   the build is where it is readable). A failure stops the deploy.
// - A PREVIEW build never touches the live database. With PREVIEW_DATABASE_URL
//   set it migrates and seeds that test database, which every preview shares;
//   a failure there is printed and the build goes on, so a test database two
//   branches disagree about can never block a pull request. With none set it
//   does nothing and the preview has no database.
// - Off Vercel (a laptop, the end-to-end stack) it migrates DATABASE_URL when
//   set, as before.
//
// When SEED_ADMINS is set as well, the seed runs after the migrations; the
// seed itself is idempotent (it inserts only what is missing).

import { spawnSync } from "node:child_process"
import { databaseUrlOf, isPreview } from "./db-url.mjs"

const url = databaseUrlOf(process.env)
const preview = isPreview(process.env)

if (!url) {
  console.log(preview
    ? "db-migrate-on-build: a preview build with no PREVIEW_DATABASE_URL, so no database (the live one is never used here)"
    : "db-migrate-on-build: no DATABASE_URL, skipping migrations")
  process.exit(0)
}

// The children read DATABASE_URL (drizzle.config.ts, scripts/db-seed.ts): hand them the one this build may use.
const env = { ...process.env, DATABASE_URL: url }

const run = (args) => {
  const result = spawnSync("npx", args, { stdio: "inherit", env })
  if (result.status === 0) return true
  if (!preview) process.exit(result.status ?? 1)
  console.warn(`db-migrate-on-build: "${args.join(" ")}" failed on the preview database; the build goes on`)
  return false
}

console.log(`db-migrate-on-build: applying migrations to the ${preview ? "preview" : "configured"} database`)
const migrated = run(["drizzle-kit", "migrate"])

if (migrated && process.env.SEED_ADMINS) {
  console.log("db-migrate-on-build: seeding (SEED_ADMINS is set)")
  run(["tsx", "scripts/db-seed.ts"])
}
