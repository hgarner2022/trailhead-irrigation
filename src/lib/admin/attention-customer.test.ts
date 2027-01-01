import { describe, expect, it } from "vitest"
import { attention, type ShapeInput } from "./shape"

const input = (alerts: unknown[]) => ({ now: new Date("2027-04-10T18:00:00Z"), alerts, queueProblems: [], visits: [], dismissals: [], passes: [], customers: [], jobs: [], payments: [], invoices: [] }) as unknown as ShapeInput

describe("Home's row for a customer's own change", () => {
  it("names the visit from the alert key, so the row opens that visit, and carries the alert's words", () => {
    const rows = attention(input([{ kind: "customer-changed", key: "visit-1:cancelled:2027-04-10T15:00:00.000Z", message: "Andrea Smith canceled Spring turn-on, Wed, Apr 28, Erie. The day is free.", passId: "job-1", createdAt: new Date("2027-04-10T15:00:00Z") }]), [])
    expect(rows).toEqual([{ key: "visit-1:cancelled:2027-04-10T15:00:00.000Z", kind: "customer-changed", visitId: "visit-1", message: "Andrea Smith canceled Spring turn-on, Wed, Apr 28, Erie. The day is free.", since: "2027-04-10T15:00:00Z" }])
  })
})

describe("Home's row for paused texts", () => {
  it("keeps its own kind (not a task that needs a retry) and the alert's words", () => {
    const message = "Texts are paused until the number is registered with the carriers (Twilio error 30034). Every text goes by email instead."
    const rows = attention(input([{ kind: "texts-paused", key: "paused", message, passId: null, createdAt: new Date("2027-04-10T15:00:00Z") }]), [])
    expect(rows).toEqual([{ key: "paused", kind: "texts-paused", message, since: "2027-04-10T15:00:00Z" }])
  })
  it("stays off Home once the office dismissed it", () => {
    const i = { ...input([{ kind: "texts-paused", key: "paused", message: "m", passId: null, createdAt: new Date("2027-04-10T15:00:00Z") }]), dismissed: [{ kind: "texts-paused", key: "paused" }] } as unknown as ShapeInput
    expect(attention(i, [])).toEqual([])
  })
})

describe("Home's row for a text that was not delivered", () => {
  const alert = (key: string) => ({ kind: "text-undelivered", key, message: "Text not delivered: Hannah, date set. Filtered by the carrier.", createdAt: new Date("2027-04-10T15:00:00Z") })
  it("opens the visit when the message had one", () => {
    expect(attention(input([alert("visit-1:c100:m1")]), [])).toEqual([{ key: "visit-1:c100:m1", kind: "text-undelivered", visitId: "visit-1", message: "Text not delivered: Hannah, date set. Filtered by the carrier.", since: "2027-04-10T15:00:00Z" }])
  })
  it("opens the customer when the message had no visit", () => {
    expect(attention(input([alert("-:c100:m2")]), [])).toEqual([{ key: "-:c100:m2", kind: "text-undelivered", customerId: "c100", message: "Text not delivered: Hannah, date set. Filtered by the carrier.", since: "2027-04-10T15:00:00Z" }])
  })
})

describe("Home's row for a customer's unread reply", () => {
  const reply = (key: string, message: string) => ({ kind: "text-reply", key, message, passId: null, createdAt: new Date("2027-04-10T15:00:00Z") })
  it("reads \"{Name} texted: {preview}\" and names the conversation it opens, for a customer and for a number no customer has", () => {
    expect(attention(input([reply("customer:c100", "Andrea Dalton texted: Can you come Tuesday?")]), [])).toEqual([{ key: "customer:c100", kind: "text-reply", conversationId: "customer:c100", message: "Andrea Dalton texted: Can you come Tuesday?", since: "2027-04-10T15:00:00Z" }])
    expect(attention(input([reply("phone:+17205550999", "Unknown texted: Hi")]), [])[0]).toMatchObject({ kind: "text-reply", conversationId: "phone:+17205550999" })
  })
  it("is not a failed-task row, and stays off Home once dismissed", () => {
    const i = { ...input([reply("customer:c100", "m")]), dismissed: [{ kind: "text-reply", key: "customer:c100" }] } as unknown as ShapeInput
    expect(attention(i, [])).toEqual([])
  })
})

describe("the card rows are the customer's (Jan 1 2027)", () => {
  const now = new Date("2027-04-10T18:00:00Z")
  const pass = (id: string, season: number, over: Record<string, unknown> = {}) => ({ id, number: `TH-${season}-0001`, season, clientId: "c1", firstName: "Devon", lastName: "Hale", status: "active", visits: [], ...over })
  const base = (customers: unknown[]) => ({ ...input([]), now, customers }) as unknown as ShapeInput

  it("a failed card is one row per customer, named, whatever passes they hold", () => {
    const failedAt = "2027-04-09T15:00:00Z"
    const customers = [{ id: "c1", firstName: "Devon", lastName: "Hale", hasPass: true, card: { last4: "4242", failedAt } }]
    const rows = attention(base(customers), [pass("p1", 2027, { cardFailedAt: failedAt }), pass("p2", 2028, { cardFailedAt: failedAt })] as never)
    expect(rows).toEqual([{ kind: "charge-failed", key: `c1@${failedAt}`, customerId: "c1", message: "The card for Devon Hale didn't go through; Devon has the update link", since: failedAt }])
  })

  it("a card that expires before the blowout is one row per customer, named, with no age, ordered by the month it ends", () => {
    const rows = attention(base([]), [pass("p1", 2027, { cardExpires: "2027-06" }), pass("p2", 2028, { cardExpires: "2027-06" })] as never)
    expect(rows).toEqual([{ kind: "card-expiring", key: "p1", passId: "p1", customerId: "c1", noAge: true, message: "The card for Devon Hale expires before the October blowout", since: "2027-06-01T00:00:00Z" }])
  })
})
