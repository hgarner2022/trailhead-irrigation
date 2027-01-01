import { test } from "node:test"
import assert from "node:assert/strict"
import { databaseUrlOf, isPreview } from "./db-url.mjs"

const live = "postgres://u:p@live.example/db"
const own = "postgres://u:p@preview.example/db"

test("off Vercel it is DATABASE_URL, as before", () => {
  assert.equal(databaseUrlOf({ DATABASE_URL: live }), live)
  assert.equal(databaseUrlOf({ DATABASE_URL: live, PREVIEW_DATABASE_URL: own }), live)
  assert.equal(databaseUrlOf({}), undefined)
})
test("a production deployment reads the live database", () => {
  assert.equal(databaseUrlOf({ VERCEL: "1", VERCEL_ENV: "production", DATABASE_URL: live, PREVIEW_DATABASE_URL: own }), live)
})
test("a preview never reads the live database", () => {
  assert.equal(databaseUrlOf({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live }), undefined)
  assert.equal(databaseUrlOf({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live, PREVIEW_DATABASE_URL: " " }), undefined)
  assert.equal(databaseUrlOf({ VERCEL: "1", DATABASE_URL: live }), undefined)
  assert.equal(databaseUrlOf({ VERCEL: "1", VERCEL_ENV: "development", DATABASE_URL: live }), undefined)
})
test("a preview reads its own database when it has one", () => {
  assert.equal(databaseUrlOf({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live, PREVIEW_DATABASE_URL: `${own}\n` }), own)
})
test("isPreview", () => {
  assert.equal(isPreview({}), false)
  assert.equal(isPreview({ VERCEL: "1", VERCEL_ENV: "production" }), false)
  assert.equal(isPreview({ VERCEL: "1", VERCEL_ENV: "preview" }), true)
})
