// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { ORG, apiDb, ctxFor, owner } from "../../test-helpers"
import { recordTwilioHealth } from "@/lib/messaging/health"
import { servicesList, servicesUpdate } from "../services/handlers"
import { settingsGet, settingsUpdate } from "./handlers"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

// The settings are one JSON value on the organization. A save that read the whole value, changed one key and wrote the whole value back
// took every other key back to what it read: a save of another section, a service's dates or the texting health written in between was lost.
describe("settings saved at the same moment", () => {
  it("two sections saved together are both kept", async () => {
    const ctx = ctxFor(db, owner)
    await Promise.all([
      callApi(ctx, settingsUpdate, { section: "billing", value: { dueDays: 45, collectsSalesTax: false, salesTaxPercent: 0 } }),
      callApi(ctx, settingsUpdate, { section: "changeOnline", value: { closedDays: 4 } }),
      callApi(ctx, settingsUpdate, { section: "bookingNotice", value: { days: 3 } }),
    ])
    const out = await callApi(ctx, settingsGet, {})
    expect({ dueDays: out.billing.dueDays, closedDays: out.changeOnline.closedDays, notice: out.bookingNotice.days }).toEqual({ dueDays: 45, closedDays: 4, notice: 3 })
  })
  it("a section saved while a service's dates and the texting health are written keeps all three", async () => {
    const ctx = ctxFor(db, owner)
    const blowout = (await callApi(ctx, servicesList, {})).data.find((r) => r.key === "blowout")!
    await Promise.all([
      callApi(ctx, settingsUpdate, { section: "reviewCount", value: 77 }),
      callApi(ctx, servicesUpdate, { id: blowout.id, bookableFrom: "10-05", bookableTo: "11-20" }),
      recordTwilioHealth(db, ORG, "rejected", new Date("2027-03-01T12:00:00Z")),
    ])
    const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, ORG))
    expect(org!.settings.reviewCount).toBe(77)
    expect(org!.settings.integrations?.twilio?.state).toBe("rejected")
    const window = org!.settings.windows.find((w) => w.kind === "blowout")!
    expect([window.opensOn.slice(5), window.closesOn.slice(5)]).toEqual(["10-05", "11-20"])
  })
})
