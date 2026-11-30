// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, customerPerson, eventsOf, writeKey } from "../../test-helpers"
import { passesSkipVisit } from "./handlers"

// The office's Cancel a visit in Change the pass is the one cancel flow (journeys audit, Nov 30 2026): the customer is held to the 24-hour cut-off, staff are not, and the
// optional reason is kept in the visit's history as `visits.cancel` and `visits.cancelSelf` keep theirs.
let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

describe("passes.skipVisit by the office", () => {
  it("cancels inside the 24 hours a customer is held to, and keeps the reason", async () => {
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, "p6-turn-on"))
    await db.update(s.visit).set({ status: "scheduled", scheduledOn: "2027-05-10", personId: "person_truck-1" }).where(eq(s.visit.id, visit!.id))
    const late = "2027-05-09T17:00:00Z"
    await expect(callApi(ctxFor(db, customerPerson(visit!.customerId), late), passesSkipVisit, { id: "p6", kind: "turn-on" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(callApi(ctxFor(db, writeKey, late), passesSkipVisit, { id: "p6", kind: "turn-on", reason: "Moving away" })).resolves.toMatchObject({ status: "skipped" })
    expect(await eventsOf(db, { kind: "visit.skipped", visitId: visit!.id })).toMatchObject([{ detail: { name: "Spring turn-on", visit: "turn-on", reason: "Moving away" } }])
  })
})
