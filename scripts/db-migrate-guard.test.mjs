import { test } from "node:test"
import assert from "node:assert/strict"
import { shouldMigrate } from "./db-migrate-guard.mjs"

const live = "postgres://u:p@live.example/db"
const own = "postgres://u:p@preview.example/db"

test("a build that is not on Vercel migrates the database it was given", () => {
  assert.equal(shouldMigrate({ DATABASE_URL: live }), true)
  assert.equal(shouldMigrate({}), false)
})
test("on Vercel a production build migrates", () => {
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "production", DATABASE_URL: live }), true)
})
test("a preview never migrates the live database", () => {
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live }), false)
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "development", DATABASE_URL: live }), false)
  assert.equal(shouldMigrate({ VERCEL: "1", DATABASE_URL: live }), false)
  // the old switch is gone: it migrated whatever DATABASE_URL held, which on a preview was the live database
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live, MIGRATE_ON_PREVIEW: "on" }), false)
})
test("a preview with a database of its own migrates that one", () => {
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live, PREVIEW_DATABASE_URL: own }), true)
})
