import { test } from "node:test"
import assert from "node:assert/strict"
import { shouldMigrate } from "./db-migrate-guard.mjs"

test("a build that is not on Vercel migrates, as before", () => {
  assert.equal(shouldMigrate({}), true)
})
test("on Vercel only a production build migrates", () => {
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "production" }), true)
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "preview" }), false)
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "development" }), false)
  assert.equal(shouldMigrate({ VERCEL: "1" }), false)
})
test("MIGRATE_ON_PREVIEW lets a preview with its own database migrate", () => {
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "preview", MIGRATE_ON_PREVIEW: "on" }), true)
  assert.equal(shouldMigrate({ VERCEL: "1", VERCEL_ENV: "preview", MIGRATE_ON_PREVIEW: "off" }), false)
})
