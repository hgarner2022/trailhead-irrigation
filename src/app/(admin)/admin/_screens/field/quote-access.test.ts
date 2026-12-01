import { describe, expect, it } from "vitest"
import { quoteByHand } from "../design/quotes/quote-fixtures"
import { QUOTES_NOW } from "../design/quotes/quote-model"
import { createQuoteStore } from "../design/quotes/quote-store"
import { partyOfChoice } from "../design/walkthrough/walk-new-job"
import { canSeeQuote, quoteTarget, quotesFor } from "./quote-access"

const party = { customerId: "andrea", customer: "Andrea Dalton", first: "Andrea", phone: "(970) 555-0123", email: "andrea.dalton@example.com", contact: "text" as const, street: "480 Briggs St", town: "Erie" }

describe("a quote made in the field is the office's quote", () => {
  it("is the record the office's New quote makes, plus who made it", () => {
    const field = createQuoteStore([])
    const office = createQuoteStore([])
    const a = field.createByHand({ ...party, service: "Sprinkler repair", at: QUOTES_NOW, price: 145, by: "me" })
    const b = office.createByHand({ ...party, service: "Sprinkler repair", at: QUOTES_NOW, price: 145 })
    const { createdBy, ...rest } = field.getSnapshot().quotes[a]!
    expect(createdBy).toBe("me")
    expect(rest).toEqual(office.getSnapshot().quotes[b])
    expect(rest).toEqual(quoteByHand({ id: a, ...party, service: "Sprinkler repair", at: QUOTES_NOW, price: 145 }))
  })
  it("sends, is approved by hand and makes the job exactly as the office's store does", () => {
    const s = createQuoteStore([])
    const id = s.createByHand({ ...party, service: "Sprinkler repair", at: QUOTES_NOW, price: 145, by: "me" })
    s.send(id, { via: "both", deposit: { amount: 50 }, at: QUOTES_NOW })
    expect(s.getSnapshot().quotes[id]).toMatchObject({ state: "sent", total: 145, sentVia: "both", deposit: { amount: 50 } })
    const job = s.approve(id, { by: "Ryan", deposit: { how: "cash" }, at: QUOTES_NOW })
    expect(s.getSnapshot().quotes[id]).toMatchObject({ state: "approved", jobId: job, decidedBy: "Ryan" })
    expect(s.getSnapshot().jobs[job!]!.approvedTotal).toBe(145)
  })
  it("partyOfChoice carries a customer the office knows", () => {
    expect(partyOfChoice({ chosen: "andrea", isNew: false } as never).customer).toBe("Andrea Dalton")
  })
})

describe("who sees which quote", () => {
  const mine = quoteByHand({ id: "Q-1", ...party, service: "x", at: QUOTES_NOW, by: "me" })
  const theirs = quoteByHand({ id: "Q-2", ...party, customerId: "z", service: "x", at: QUOTES_NOW, by: "other" })
  const onMyRoute = quoteByHand({ id: "Q-3", ...party, customerId: "c9", service: "x", at: QUOTES_NOW })
  it("a tech sees their own customers' quotes and the ones they made", () => {
    const v = { role: "tech" as const, me: "me", customerIds: ["c9"] }
    expect(quotesFor([mine, theirs, onMyRoute], v).map((q) => q.id)).toEqual(["Q-1", "Q-3"])
    expect(canSeeQuote(theirs, v)).toBe(false)
  })
  it("an admin sees every quote", () => {
    expect(quotesFor([mine, theirs, onMyRoute], { role: "admin", me: "x", customerIds: [] })).toHaveLength(3)
  })
  it("reads the office's quote and job links", () => {
    expect(quoteTarget("/admin/quotes?quote=Q-2026-0007")).toEqual({ kind: "quote", id: "Q-2026-0007" })
    expect(quoteTarget("/admin/jobs?job=qj-0007")).toEqual({ kind: "job", id: "qj-0007" })
    expect(quoteTarget("/admin/jobs?job=abc")).toBeNull()
    expect(quoteTarget("/admin/customers?customer=x")).toBeNull()
  })
})
