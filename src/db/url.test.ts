import { describe, expect, it } from "vitest"
import { databaseUrlOf as scriptRule } from "../../scripts/db-url.mjs"
import { databaseUrlOf } from "./url"

const live = "postgres://u:p@live.example/db"
const own = "postgres://u:p@preview.example/db"

const CASES: Record<string, string | undefined>[] = [
  {},
  { DATABASE_URL: live },
  { DATABASE_URL: ` ${live}\n` },
  { DATABASE_URL: live, PREVIEW_DATABASE_URL: own },
  { VERCEL: "1", VERCEL_ENV: "production", DATABASE_URL: live, PREVIEW_DATABASE_URL: own },
  { VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live },
  { VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live, PREVIEW_DATABASE_URL: own },
  { VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live, PREVIEW_DATABASE_URL: "  " },
  { VERCEL: "1", VERCEL_ENV: "development", DATABASE_URL: live },
  { VERCEL: "1", DATABASE_URL: live },
]

describe("databaseUrlOf", () => {
  it("a preview never reads the live database", () => {
    expect(databaseUrlOf({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live })).toBeUndefined()
    expect(databaseUrlOf({ VERCEL: "1", DATABASE_URL: live })).toBeUndefined()
  })
  it("a preview reads its own database when it has one", () => {
    expect(databaseUrlOf({ VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: live, PREVIEW_DATABASE_URL: own })).toBe(own)
  })
  it("production and everything off Vercel read DATABASE_URL", () => {
    expect(databaseUrlOf({ VERCEL: "1", VERCEL_ENV: "production", DATABASE_URL: live, PREVIEW_DATABASE_URL: own })).toBe(live)
    expect(databaseUrlOf({ DATABASE_URL: live, PREVIEW_DATABASE_URL: own })).toBe(live)
  })
  it("is the same rule as the build scripts' copy", () => {
    for (const env of CASES) expect(databaseUrlOf(env)).toBe(scriptRule(env))
  })
})
