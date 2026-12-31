// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../core/call"
import { apiDb, ctxFor, customerPerson, ORG, owner, tech } from "../test-helpers"
import { messagesList } from "./messages/handlers"
import { passesGet } from "./passes/handlers"

// What a tech and a customer are not told by the API, whatever a screen chooses to draw.

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  await db.insert(s.person).values({ id: "person_tech_x", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
  await db.update(s.visit).set({ personId: "person_tech_x", scheduledOn: "2027-04-27", status: "scheduled", stopOrder: 2 }).where(eq(s.visit.id, "p1-turn-on"))
  await db.insert(s.messageLog).values([
    { organizationId: ORG, customerId: "c100", visitId: "p1-turn-on", kind: "invoice", key: "inv-x", channel: "sms", to: "+13035550142", body: "Pay https://trail.test/pay/abc", status: "sent" },
    { organizationId: ORG, customerId: "c100", visitId: "p1-turn-on", kind: "date-set", key: "date-x", channel: "sms", to: "+13035550142", body: "Your day is set", status: "sent" },
  ])
})
afterAll(() => db.close())

const at = "2027-04-20T18:00:00Z"

describe("privacy at the API", () => {
  it("a tech's message list has no invoice message or pay link", async () => {
    const list = async (p: typeof owner) => (await callApi(ctxFor(db, p, at), messagesList, { visitId: "p1-turn-on" })).data.map((m) => m.kind).sort()
    expect(await list(tech)).toEqual(["date-set"])
    expect(await list(owner)).toEqual(["date-set", "invoice"])
  })

  it("a customer reading their pass gets no route order and no Jobber link", async () => {
    const pass = await callApi(ctxFor(db, customerPerson("c100"), at), passesGet, { id: "p1" })
    const visit = pass.visits.find((v) => v.id === "p1-turn-on")!
    expect(visit).toMatchObject({ stopOrder: null, jobberRequestUrl: null })
  })
})
