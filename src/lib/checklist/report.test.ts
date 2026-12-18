import { describe, expect, it } from "vitest"
import { reportIncluded, shapeVisitReport } from "./report"

const visit = { id: "v1", customerId: "c1", status: "completed" }
const url = (id: string) => `/p/${id}`

describe("shapeVisitReport", () => {
  it("keeps only ticked items, in order, once each, and only the photos the customer may see", () => {
    const report = shapeVisitReport(
      "c1",
      [visit, { id: "v2", customerId: "c1", status: "completed" }],
      [
        { visitId: "v1", label: "B", position: 1, done: true },
        { visitId: "v1", label: "A", position: 0, done: true },
        { visitId: "v1", label: "Open", position: 2, done: false },
        { visitId: "v2", label: "A", position: 0, done: true },
      ],
      [
        { id: "p1", visitId: "v1", addedBy: "ryan@example.com", shownToCustomer: true },
        { id: "p2", visitId: "v1", addedBy: "ryan@example.com", shownToCustomer: false },
        { id: "p3", visitId: "v1", addedBy: "customer", shownToCustomer: false },
        { id: "p4", visitId: "v1", addedBy: "ryan@example.com", shownToCustomer: true, deletedAt: new Date() },
        { id: "p5", visitId: "v9", addedBy: "ryan@example.com", shownToCustomer: true },
      ],
      url,
    )
    expect(report).toEqual({ items: [{ label: "A", done: true }, { label: "B", done: true }], photos: [{ url: "/p/p1" }, { url: "/p/p3" }] })
  })
  it("is null with nothing ticked and no visible photo, for a visit not Complete and for another customer's visit", () => {
    const items = [{ visitId: "v1", label: "A", position: 0, done: true }]
    expect(shapeVisitReport("c1", [visit], [{ ...items[0]!, done: false }], [{ id: "p2", visitId: "v1", addedBy: "x@y", shownToCustomer: false }], url)).toBeNull()
    expect(shapeVisitReport("c1", [{ ...visit, status: "scheduled" }], items, [], url)).toBeNull()
    expect(shapeVisitReport("c2", [visit], items, [], url)).toBeNull()
  })
  it("a staff photo marked shown is not shown before the visit is Complete", () => {
    expect(shapeVisitReport("c1", [{ ...visit, status: "scheduled" }], [], [{ id: "p1", visitId: "v1", addedBy: "x@y", shownToCustomer: true }], url)).toBeNull()
  })
})

describe("reportIncluded", () => {
  it("is on unless the invoice was sent with report: false", () => {
    expect(reportIncluded(undefined)).toBe(true)
    expect(reportIncluded({})).toBe(true)
    expect(reportIncluded({ report: false })).toBe(false)
  })
})
