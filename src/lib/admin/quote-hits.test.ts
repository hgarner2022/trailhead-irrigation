import { describe, expect, it } from "vitest"
import { quoteHits, type QuoteSearchRow } from "./quote-hits"

const row = (over: Partial<QuoteSearchRow> = {}): QuoteSearchRow => ({ id: "q1", number: "Q-2027-0005", state: "sent", customerId: "c1", jobId: null, customerName: "Andrea Dalton", serviceName: "Christmas lights", address: "212 Spruce Ct", total: 1200, ...over })

describe("quoteHits", () => {
  it("names the number and the customer, with the service, street, total and state under it, and opens the customer until the quote is approved", () => {
    expect(quoteHits([row()])).toEqual([{ kind: "quote", id: "q1", title: "Q-2027-0005, Andrea Dalton", detail: "Christmas lights, 212 Spruce Ct · $1,200 · Sent", href: "/admin/customers?customer=c1" }])
  })
  it("opens the job an approved quote made", () => {
    expect(quoteHits([row({ state: "approved", jobId: "j9" })])[0]!.href).toBe("/admin/jobs?job=j9")
  })
  it("shows three at most", () => {
    expect(quoteHits([row({ id: "a" }), row({ id: "b" }), row({ id: "c" }), row({ id: "d" })])).toHaveLength(3)
  })
})
