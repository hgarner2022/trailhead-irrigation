import { describe, expect, it } from "vitest"
import { MESSAGES } from "@/emails/messages/catalog"
import { NOT_PUSHED, PUSHES, attentionKindOf, pushBody, pushRecipients, pushesFor, pushOf } from "./push-model"

const people = [
  { id: "ryan", role: "admin" as const },
  { id: "hannah", role: "admin" as const },
  { id: "aaron", role: "tech" as const },
  { id: "sam", role: "tech" as const },
]

describe("push notifications invent nothing", () => {
  it("every push is a Needs action kind or a message to the crew that exists", () => {
    const crew = MESSAGES.filter((m) => m.klass === "to the crew")
    for (const p of PUSHES) {
      if (p.source.from === "crew-message") {
        const id = p.source.id
        const m = crew.find((c) => c.id === id)
        expect(m, p.id).toBeDefined()
        expect(m!.name).toBe(p.title)
      } else expect(p.title.length).toBeGreaterThan(0)
    }
    expect(new Set(PUSHES.map((p) => p.id)).size).toBe(PUSHES.length)
  })

  it("a customer's reply and a payment received send nothing: the office has no alert for them", () => {
    expect(NOT_PUSHED.map((n) => n.what)).toEqual(["A customer replied to a text", "A payment was received"])
    expect(PUSHES.some((p) => /repl|received|payment/i.test(p.title))).toBe(false)
  })

  it("the body is the crew text's own sentence without the opener and the link", () => {
    expect(pushBody("Trailhead: Wed, Apr 28 at 9:00 am, Repair, Andrea Dalton, 480 Briggs St, Erie. Open the visit: https://x.test/admin/schedule?visit=v1")).toBe("Wed, Apr 28 at 9:00 am, Repair, Andrea Dalton, 480 Briggs St, Erie.")
    expect(pushBody("Andrea Dalton canceled Repair, Wed, Apr 28, Erie. The day is free.")).toBe("Andrea Dalton canceled Repair, Wed, Apr 28, Erie. The day is free.")
  })
})

describe("who gets a push", () => {
  it("the tech on the visit and every admin for a push about a visit", () => {
    expect(pushRecipients(pushOf("crew-assigned"), people, "aaron")).toEqual(["ryan", "hannah", "aaron"])
    expect(pushRecipients(pushOf("customer-changed"), people, "sam")).toEqual(["ryan", "hannah", "sam"])
  })

  it("admins only for money, quotes and requests, whoever has the visit", () => {
    for (const id of ["quote-decided", "new-request", "charge-failed", "overdue", "card-expiring", "new-pass"] as const) expect(pushRecipients(pushOf(id), people, "aaron")).toEqual(["ryan", "hannah"])
  })

  it("a person who turned a group off gets none of it", () => {
    expect(pushRecipients(pushOf("not-closed"), people, "aaron", { aaron: ["not-closed"], hannah: ["not-closed"] })).toEqual(["ryan"])
  })

  it("a tech's settings list only what a tech can be sent; an admin's lists all", () => {
    expect(pushesFor("tech").map((p) => p.id)).toEqual(["crew-assigned", "customer-changed", "not-closed", "text-undelivered", "owed"])
    expect(pushesFor("admin")).toHaveLength(PUSHES.length)
  })

  it("maps to its Needs action row where the office has one", () => {
    expect(attentionKindOf(pushOf("customer-changed"))).toBe("customer-changed")
    expect(attentionKindOf(pushOf("new-request"))).toBe("quote-request")
    expect(attentionKindOf(pushOf("crew-assigned"))).toBeUndefined()
  })
})
