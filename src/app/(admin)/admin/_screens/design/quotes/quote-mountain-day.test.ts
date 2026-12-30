import { describe, expect, it } from "vitest"
import { quoteRowsOf, quoteTotals } from "./quote-list-model"
import { remindedOn, type QuoteRecord } from "./quote-model"

// "Today" and "this month" on the Quotes screens are the Mountain day and month, the day the server's once-a-day reminder rule counts by
// (`quote-<id>-<Mountain day>`), never the UTC ones: from 5 pm Mountain the UTC date is already tomorrow's.
const quote = (over: Partial<QuoteRecord>): QuoteRecord => ({
  id: "Q-2026-0007", customerId: "c1", customer: "Andrea Dalton", first: "Andrea", phone: "", email: "", contact: "text", service: "Repair", street: "480 Briggs St", town: "Erie",
  lines: [{ id: "l0", name: "Repair", amount: 300 }], total: 300, createdOn: "2026-12-28T12:00:00Z", sentOn: "2026-12-28T12:00:00Z", state: "sent", reminders: [], history: [], ...over,
})

describe("a quote reminded today, by the Mountain day", () => {
  it("still reads reminded at 6 pm Mountain when the reminder went at 2 pm the same day", () => {
    // 2 pm Mountain Dec 30 is 21:00 UTC Dec 30; 6 pm Mountain Dec 30 is 01:00 UTC Dec 31
    const [row] = quoteRowsOf([quote({ reminders: [{ at: "2026-12-30T21:00:00Z", via: "text" }] })], "2026-12-31T01:00:00Z")
    expect(row!.remindedToday).toBe(true)
    expect(remindedOn(quote({ reminders: [{ at: "2026-12-30T21:00:00Z", via: "text" }] }), "2026-12-31T01:00:00Z")).toBe(true)
  })
  it("may be reminded again the next morning when the reminder went at 6 pm Mountain the evening before", () => {
    // 6 pm Mountain Dec 29 is 01:00 UTC Dec 30; 9 am Mountain Dec 30 is 16:00 UTC Dec 30
    const [row] = quoteRowsOf([quote({ reminders: [{ at: "2026-12-30T01:00:00Z", via: "text" }] })], "2026-12-30T16:00:00Z")
    expect(row!.remindedToday).toBe(false)
    expect(remindedOn(quote({ reminders: [{ at: "2026-12-30T01:00:00Z", via: "text" }] }), "2026-12-30T16:00:00Z")).toBe(false)
  })
})

describe("approved and declined this month, by the Mountain month", () => {
  it("still counts a December approval at 6 pm Mountain on December 31", () => {
    const rows = quoteRowsOf([quote({ state: "approved", decidedOn: "2026-12-31T12:00:00Z" }), quote({ id: "Q-2026-0008", state: "declined", decidedOn: "2026-12-05T12:00:00Z" })], "2027-01-01T01:00:00Z")
    const totals = quoteTotals(rows, "2027-01-01T01:00:00Z")
    expect(totals.approved).toEqual({ total: 300, count: 1 })
    expect(totals.declined).toEqual({ total: 300, count: 1 })
  })
  it("starts the new month at midnight Mountain", () => {
    const rows = quoteRowsOf([quote({ state: "approved", decidedOn: "2026-12-31T12:00:00Z" })], "2027-01-01T08:00:00Z")
    expect(quoteTotals(rows, "2027-01-01T08:00:00Z").approved.count).toBe(0)
  })
})
