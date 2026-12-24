// @vitest-environment node
// The number customers text (Dec 23 2026): the one our texts are sent from when there is one, else the company's phone. The numbers here are pretend.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { DEFAULT_COMPANY_DETAILS } from "../company"
import { loadCompany } from "./company"
import { textingPhone } from "./texting-phone"

const configure = (from: string) => {
  vi.stubEnv("TWILIO_ACCOUNT_SID", "ACtest")
  vi.stubEnv("TWILIO_AUTH_TOKEN", "tok")
  vi.stubEnv("TWILIO_FROM", from)
}
beforeEach(() => configure(""))
afterEach(() => vi.unstubAllEnvs())

describe("textingPhone", () => {
  it.each(["+15555550100", "15555550100", "(555) 555-0100", " +1 555 555 0100 "])("is the sending number, in E.164, from %j", (from) => {
    configure(from)
    expect(textingPhone()).toBe("+15555550100")
  })
  it.each([["unset", ""], ["a Messaging Service SID", "MG0123456789abcdef0123456789abcdef"], ["a SID whose digits count ten", "MGabcdefabcdefabcdefabcd5555550100"], ["a short code", "55555"], ["a sender name", "Trailhead"]])("is null when the sender is %s", (_, from) => {
    configure(from)
    expect(textingPhone()).toBeNull()
  })
  it("is null while Twilio itself is not configured, because the webhook then takes nothing", () => {
    configure("+15555550100")
    vi.stubEnv("TWILIO_AUTH_TOKEN", "")
    expect(textingPhone()).toBeNull()
  })
})

describe("loadCompany", () => {
  let db: TestDb
  beforeAll(async () => { db = await apiDb() })
  afterAll(() => db.close())

  it("carries the sending number for Text Ryan and leaves the company's phone for Call Ryan", async () => {
    configure("+15555550100")
    expect(await loadCompany(db, ORG)).toMatchObject({ textPhone: "+15555550100", textDisplay: "(555) 555-0100", phoneSms: "sms:5555550100", phone: "+19706927270", phoneDisplay: "(970) 692-7270", phoneTel: "tel:9706927270" })
  })
  it("reads the company's phone for both with no sending number, the saved one included", async () => {
    expect(await loadCompany(db, ORG)).toEqual(DEFAULT_COMPANY_DETAILS)
    const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, ORG))
    await db.update(s.organization).set({ settings: { ...org!.settings, company: { phone: "+13035550199" } } as never }).where(eq(s.organization.id, ORG))
    expect(await loadCompany(db, ORG)).toMatchObject({ textPhone: "+13035550199", textDisplay: "(303) 555-0199", phoneSms: "sms:3035550199", phoneTel: "tel:3035550199" })
  })
  it("still carries the sending number when the settings cannot be read", async () => {
    configure("+15555550100")
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const broken = { select: () => { throw new Error("no database") } } as never
    expect(await loadCompany(broken, ORG)).toMatchObject({ textPhone: "+15555550100", phoneTel: "tel:9706927270" })
  })
})
