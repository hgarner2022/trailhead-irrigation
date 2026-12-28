// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { testDb, type TestDb } from "@/db/test-db"
import * as s from "@/db/schema"
import { resetPublicRate, SIGN_IN_ASKS_PER_CALLER_PER_HOUR } from "@/api/core/public-rate"
import { authAdapter } from "./adapter"
import { SIGN_IN_LINKS_PER_EMAIL, signInLinkAllowed } from "./sign-in-limit"
import { CUSTOMER, OWNER, seedAuth } from "./test-seed"

let db: TestDb
beforeAll(async () => {
  db = await testDb()
  await seedAuth(db)
})
afterAll(() => db.close())
beforeEach(async () => {
  resetPublicRate()
  await db.delete(s.authVerificationToken)
})

const NOW = new Date("2026-12-28T18:00:00Z")
const adapter = () => authAdapter(() => db)
const link = (identifier: string, token: string, expires = new Date(NOW.getTime() + 600_000)) => adapter().createVerificationToken!({ identifier, token, expires })

describe("the cap on sign-in links", () => {
  it("allows a link while fewer than three wait for the email, whatever its case, and refuses the next", async () => {
    for (let i = 0; i < SIGN_IN_LINKS_PER_EMAIL; i++) {
      expect(await signInLinkAllowed(db, OWNER, "203.0.113.1", NOW)).toBe(true)
      await link(OWNER, `t${i}`)
    }
    expect(await signInLinkAllowed(db, OWNER.toUpperCase(), "203.0.113.2", NOW)).toBe(false)
    // another email is not held by it
    expect(await signInLinkAllowed(db, CUSTOMER, "203.0.113.2", NOW)).toBe(true)
  })

  it("a link that was used, or has expired, no longer counts", async () => {
    await link(OWNER, "a")
    await link(OWNER, "b")
    await link(OWNER, "c")
    expect(await signInLinkAllowed(db, OWNER, undefined, NOW)).toBe(false)
    await adapter().useVerificationToken!({ identifier: OWNER, token: "a" })
    expect(await signInLinkAllowed(db, OWNER, undefined, NOW)).toBe(true)
    await link(OWNER, "old", new Date(NOW.getTime() - 1000))
    expect(await signInLinkAllowed(db, OWNER, undefined, NOW)).toBe(true)
    expect(await signInLinkAllowed(db, OWNER, undefined, new Date(NOW.getTime() + 601_000))).toBe(true)
  })

  it("brakes one client address by the hour, whatever emails it names", async () => {
    for (let i = 0; i < SIGN_IN_ASKS_PER_CALLER_PER_HOUR; i++) expect(await signInLinkAllowed(db, i % 2 ? OWNER : CUSTOMER, "203.0.113.9", NOW)).toBe(true)
    expect(await signInLinkAllowed(db, OWNER, "203.0.113.9", NOW)).toBe(false)
    expect(await signInLinkAllowed(db, OWNER, "203.0.113.10", NOW)).toBe(true)
    expect(await signInLinkAllowed(db, OWNER, "203.0.113.9", new Date(NOW.getTime() + 3_601_000))).toBe(true)
  })

  it("a count that cannot be read allows the link", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const broken = new Proxy({}, { get() { throw new Error("database down") } }) as never
    expect(await signInLinkAllowed(broken, OWNER, "203.0.113.11", NOW)).toBe(true)
    vi.restoreAllMocks()
  })
})
