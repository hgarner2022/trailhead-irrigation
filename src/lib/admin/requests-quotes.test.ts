import { describe, expect, it } from "vitest"
import type { QuoteOutType } from "@/api/v1/quotes/schemas"
import type { RequestOutType } from "@/api/v1/requests/schemas"
import { approvedJobOf, dayAt, knownCustomersOf, linesForApi, quoteChannel, quoteRecordOf, reasonKey, reasonWords, requestDataOf } from "./requests-quotes"

const request = (over: Partial<RequestOutType> = {}): RequestOutType => ({
  id: "rq1", firstName: "Rosa", lastName: "Delgado", phone: "(970) 555-0166", email: "rosa@example.com", contact: "text", street: "212 Spruce Ct", town: "Louisville", zip: "80027",
  serviceKey: null, serviceName: "Christmas lights", words: "The roofline.", source: "contact-form", receivedAt: "2026-12-08T16:02:00.000Z", state: "new", archiveReason: null, becameQuoteId: null, becameJobId: null, customerId: null, ...over,
})

const quote = (over: Partial<QuoteOutType> = {}): QuoteOutType => ({
  id: "q1", number: "Q-2026-0007", state: "draft", customerId: "c1", propertyId: "p1", requestId: "rq1", jobId: null, createdBy: "ryan@example.com", serviceName: "Christmas lights", words: "The roofline.",
  lines: [{ name: "Roofline", description: "All of it", quantity: 1, unitPrice: 900, taxable: true, serviceKey: "lights" }, { name: "Trees", description: null, quantity: 2, unitPrice: 150, taxable: false, serviceKey: null }],
  amount: 1200, tax: 0, total: 1200, deposit: null, createdOn: "2026-12-09", sentOn: null, sentVia: null, decidedOn: null, outcome: null, decidedBy: null, replacedByQuoteId: null, replacesQuoteId: null, archivedAt: null, archiveReason: null, createdAt: "2026-12-09T15:00:00.000Z", ...over,
})

const party = { customerName: "Rosa Delgado", first: "Rosa", phone: "(970) 555-0166", email: "rosa@example.com", street: "212 Spruce Ct", town: "Louisville" }

describe("a request on the screens", () => {
  it("is New until someone has opened it, with the person's words and no photos (they are not built)", () => {
    expect(requestDataOf(request())).toMatchObject({ id: "rq1", first: "Rosa", last: "Delgado", service: "Christmas lights", seen: false, photos: [], contact: "text" })
    expect(requestDataOf(request({ state: "seen" })).seen).toBe(true)
  })
  it("reads an archived request with the screens' words and the moment it was archived", () => {
    const r = requestDataOf(request({ state: "archived", archiveReason: "not-a-fit" }), { events: [{ kind: "request.archived", at: "2026-12-09T10:00:00.000Z" }] })
    expect(r.archived).toEqual({ reason: "Not a fit", at: "2026-12-09T10:00:00.000Z" })
  })
  it("carries the quote it became by its number, so the plain page names it", () => {
    const r = requestDataOf(request({ state: "seen", becameQuoteId: "q1", customerId: "c1" }), { quoteNumber: "Q-2026-0007", events: [{ kind: "request.became-quote", at: "2026-12-09T11:00:00.000Z" }] })
    expect(r.becameQuote).toEqual({ quoteId: "Q-2026-0007", customerId: "c1", at: "2026-12-09T11:00:00.000Z" })
  })
  it("turns the API's reasons into the dialogs' words and back", () => {
    for (const [key, words] of [["spam", "Spam"], ["question-answered", "Question answered"], ["not-a-fit", "Not a fit"], ["duplicate", "Duplicate"], ["no-answer", "No answer"]] as const) {
      expect(reasonWords(key)).toBe(words)
      expect(reasonKey(words)).toBe(key)
    }
  })
  it("matches against the customers it is given, by name, contact and street", () => {
    expect(knownCustomersOf([{ id: "c1", firstName: "Rosa", lastName: "Delgado", email: "rosa@example.com", phone: "(970) 555-0166", address: "212 Spruce Ct", town: "Louisville" }])).toEqual([{ id: "c1", name: "Rosa Delgado", email: "rosa@example.com", phone: "(970) 555-0166", street: "212 Spruce Ct, Louisville" }])
  })
})

describe("a quote on the screens", () => {
  it("is shown by its number, with the lines as the editor reads them (a quantity only above one)", () => {
    const r = quoteRecordOf(quote(), party)
    expect(r).toMatchObject({ id: "Q-2026-0007", customerId: "c1", customer: "Rosa Delgado", service: "Christmas lights", state: "draft", total: 1200, requestId: "rq1", contact: "both" })
    expect(r.lines).toEqual([{ id: "l0", name: "Roofline", description: "All of it", amount: 900, taxable: true, serviceKey: "lights" }, { id: "l1", name: "Trees", amount: 150, quantity: 2 }])
  })
  it("reads a day as noon UTC so Mountain time never shows the day before", () => {
    expect(dayAt("2026-12-09")).toBe("2026-12-09T12:00:00Z")
    expect(quoteRecordOf(quote({ state: "sent", sentOn: "2026-12-09", sentVia: "text", total: 1200 }), party)).toMatchObject({ sentOn: "2026-12-09T12:00:00Z", sentVia: "text" })
  })
  it("tells who decided it: the customer, or Ryan for a quote marked approved by hand", () => {
    expect(quoteRecordOf(quote({ state: "approved", outcome: "approved", decidedOn: "2026-12-10", decidedBy: "customer", jobId: "j1" }), party)).toMatchObject({ decidedBy: "customer", jobId: "j1" })
    expect(quoteRecordOf(quote({ state: "approved", outcome: "approved", decidedOn: "2026-12-10", decidedBy: "ryan@example.com", jobId: "j1" }), party).decidedBy).toBe("Ryan")
  })
  it("links a revision to the quotes before and after it by number, and keeps the customer's own link", () => {
    const numbers = new Map([["q0", "Q-2026-0006"], ["q2", "Q-2026-0008"]])
    const r = quoteRecordOf(quote({ state: "replaced", replacesQuoteId: "q0", replacedByQuoteId: "q2", quoteUrl: "https://site.test/quote/Q-2026-0007?token=t" }), party, { numberOf: (id) => numbers.get(id) })
    expect(r).toMatchObject({ replaces: "Q-2026-0006", replacedBy: "Q-2026-0008", pageUrl: "https://site.test/quote/Q-2026-0007?token=t" })
  })
  it("keeps each reminder from the events and archives with the screens' words", () => {
    const r = quoteRecordOf(quote({ state: "archived", archivedAt: "2026-12-12T09:00:00.000Z", archiveReason: "no-answer" }), party, { events: [{ kind: "quote.reminded", at: "2026-12-10T09:00:00.000Z" }, { kind: "quote.sent", at: "2026-12-09T09:00:00.000Z" }] })
    expect(r.reminders).toEqual([{ at: "2026-12-10T09:00:00.000Z", via: "text" }])
    expect(r.archived).toEqual({ reason: "No answer", on: "2026-12-12T09:00:00.000Z" })
  })
  it("sends by text when the customer has a mobile number, else by email", () => {
    expect(quoteChannel({ phone: "970", email: "a@b.c" })).toBe("text")
    expect(quoteChannel({ phone: "", email: "a@b.c" })).toBe("email")
  })
  it("reads the job it made as an open job with the total it has, or a canceled one", () => {
    const q = quoteRecordOf(quote({ state: "approved", outcome: "approved", decidedOn: "2026-12-10", decidedBy: "customer", jobId: "j1" }), party)
    expect(approvedJobOf(q, { id: "j1", total: 1200, status: "open" })).toMatchObject({ jobId: "j1", approvedTotal: 1200 })
    expect(approvedJobOf(q, { id: "j1", total: 1200, status: "open" }).canceled).toBeUndefined()
    expect(approvedJobOf(q, { id: "j1", total: 1200, status: "cancelled" }).canceled).toBe(true)
  })
})

describe("the lines the API takes", () => {
  it("leaves canceled lines out and keeps each line's tax flag and catalogue service through an edit", () => {
    const q = quote()
    const lines = quoteRecordOf(q, party).lines.map((l) => (l.id === "l0" ? { ...l, amount: 1000 } : l.id === "l1" ? { ...l, canceled: true } : l))
    expect(linesForApi(lines)).toEqual([{ name: "Roofline", description: "All of it", quantity: 1, unitPrice: 1000, taxable: true, serviceKey: "lights" }])
  })
  it("gives a line added on the page no tax and no service", () => {
    expect(linesForApi([{ id: "n1", name: "Lights on the fence", amount: 200 }])).toEqual([{ name: "Lights on the fence", description: null, quantity: 1, unitPrice: 200, taxable: false }])
  })
})

describe("a quote's deposit on the screens", () => {
  it("a Draft reads what was typed, dollars or a percent, and none is no draft at all", async () => {
    const { depositDraftOf, depositForApi } = await import("./requests-quotes")
    expect(quoteRecordOf(quote(), party).depositDraft).toBeUndefined()
    expect(quoteRecordOf(quote({ deposit: { amount: 300, percent: null, paymentId: null, paid: null } }), party).depositDraft).toEqual({ mode: "dollars", value: "300" })
    expect(quoteRecordOf(quote({ deposit: { amount: 300, percent: 25, paymentId: null, paid: null } }), party).depositDraft).toEqual({ mode: "percent", value: "25" })
    expect(depositDraftOf(null)).toBeUndefined()
    // and back to what the API takes
    expect(depositForApi(undefined)).toBeNull()
    expect(depositForApi({ mode: "none", value: "" })).toBeNull()
    expect(depositForApi({ mode: "dollars", value: " 300 " })).toEqual({ amount: 300 })
    expect(depositForApi({ mode: "percent", value: "12.5" })).toEqual({ percent: 12.5 })
  })
  it("a sent quote reads the fixed dollars, and how it was paid once it was", () => {
    const due = quoteRecordOf(quote({ state: "sent", sentOn: "2026-12-09", deposit: { amount: 300, percent: 25, paymentId: null, paid: null } }), party)
    expect(due.deposit).toEqual({ amount: 300, percent: 25 })
    expect(due.depositDraft).toBeUndefined()
    const paid = quoteRecordOf(quote({ state: "approved", sentOn: "2026-12-09", outcome: "approved", deposit: { amount: 300, percent: null, paymentId: "pay_1", paid: { how: "check", paidOn: "2026-12-10", reference: "2210", refunded: false } } }), party)
    expect(paid.deposit).toEqual({ amount: 300, paid: { how: "check", reference: "2210", on: dayAt("2026-12-10") } })
    const refunded = quoteRecordOf(quote({ state: "approved", sentOn: "2026-12-09", outcome: "approved", deposit: { amount: 300, percent: null, paymentId: "pay_1", paid: { how: "card", paidOn: "2026-12-10", refunded: true } } }), party)
    expect(refunded.deposit?.paid?.refundedOn).toBeTruthy()
  })
})
