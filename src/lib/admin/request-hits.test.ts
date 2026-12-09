import { describe, expect, it } from "vitest"
import { requestHits, type RequestSearchRow } from "./request-hits"

const row = (over: Partial<RequestSearchRow> = {}): RequestSearchRow => ({ id: "r1", firstName: "Rosa", lastName: "Delgado", phone: "(970) 555-0166", email: "rosa@example.com", street: "212 Spruce Ct", town: "Louisville", serviceName: "Christmas lights", state: "new", becameQuoteId: null, becameJobId: null, ...over })

describe("requestHits", () => {
  it("finds a waiting request by name, street, service or phone and opens its page", () => {
    for (const q of ["rosa", "spruce", "christmas", "555-0166"]) expect(requestHits([row()], q)).toEqual([{ kind: "request", id: "r1", title: "Rosa Delgado", detail: "Christmas lights · Louisville", href: "/admin/requests/r1", contact: "(970) 555-0166" }])
  })
  it("leaves out archived requests and those that became a quote or a job", () => {
    expect(requestHits([row({ state: "archived" }), row({ id: "r2", becameQuoteId: "q1" }), row({ id: "r3", becameJobId: "j1" })], "rosa")).toEqual([])
  })
  it("shows three at most", () => {
    expect(requestHits([row({ id: "a" }), row({ id: "b" }), row({ id: "c" }), row({ id: "d" })], "rosa")).toHaveLength(3)
  })
})
