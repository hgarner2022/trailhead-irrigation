import { describe, expect, it } from "vitest"
import { QUOTE_ACTIONS, canQuote, nextQuoteNumber, quoteMoney, quoteStateOf, requestStateOf, requestOnList } from "./rules"

const base = { sentOn: null, outcome: null, replacedByQuoteId: null, archivedAt: null }

describe("quoteStateOf", () => {
  it("reads every state from the facts, archived first, then replaced, then the decision, then sent", () => {
    expect(quoteStateOf(base)).toBe("draft")
    expect(quoteStateOf({ ...base, sentOn: "2027-05-01" })).toBe("sent")
    expect(quoteStateOf({ ...base, sentOn: "2027-05-01", outcome: "approved" })).toBe("approved")
    expect(quoteStateOf({ ...base, sentOn: "2027-05-01", outcome: "declined" })).toBe("declined")
    expect(quoteStateOf({ ...base, sentOn: "2027-05-01", replacedByQuoteId: "q2" })).toBe("replaced")
    expect(quoteStateOf({ ...base, sentOn: "2027-05-01", outcome: "declined", archivedAt: new Date() })).toBe("archived")
    expect(quoteStateOf({ ...base, replacedByQuoteId: "q2", archivedAt: new Date() })).toBe("archived")
  })
})

describe("the transition table", () => {
  it("allows exactly the rows of the design document", () => {
    const states = ["draft", "sent", "approved", "declined", "replaced", "archived"] as const
    const allowed = Object.fromEntries(QUOTE_ACTIONS.map((a) => [a, states.filter((s) => canQuote(s, a))]))
    expect(allowed).toEqual({
      edit: ["draft"],
      send: ["draft"],
      remind: ["sent"],
      revise: ["sent"],
      approve: ["sent"],
      decline: ["sent"],
      archive: ["draft", "sent", "declined"],
    })
  })
})

describe("nextQuoteNumber", () => {
  it("counts up inside a year and starts over in a new one", () => {
    expect(nextQuoteNumber(2027, null)).toBe("Q-2027-0001")
    expect(nextQuoteNumber(2027, "Q-2027-0007")).toBe("Q-2027-0008")
    expect(nextQuoteNumber(2027, "Q-2026-0042")).toBe("Q-2027-0001")
    expect(nextQuoteNumber(2027, "Q-2027-9999")).toBe("Q-2027-10000")
  })
})

describe("quoteMoney", () => {
  it("adds the lines and the tax per line", () => {
    const lines = [{ name: "a", description: null, quantity: 2, unitPrice: 100, taxable: true }, { name: "b", description: null, quantity: 1, unitPrice: 50, taxable: false }]
    expect(quoteMoney(lines, { collectsSalesTax: false, salesTaxPercent: 0 })).toEqual({ amount: 250, tax: 0, total: 250 })
    expect(quoteMoney(lines, { collectsSalesTax: true, salesTaxPercent: 10 })).toEqual({ amount: 250, tax: 20, total: 270 })
  })
})

describe("requests", () => {
  const r = { seenAt: null, archivedAt: null, becameJobId: null, becameQuoteId: null }
  it("is New, Seen or Archived, and leaves the list once a job or a quote is made", () => {
    expect(requestStateOf(r)).toBe("new")
    expect(requestStateOf({ ...r, seenAt: new Date() })).toBe("seen")
    expect(requestStateOf({ ...r, seenAt: new Date(), archivedAt: new Date() })).toBe("archived")
    expect(requestOnList(r)).toBe(true)
    expect(requestOnList({ ...r, becameQuoteId: "q1" })).toBe(false)
    expect(requestOnList({ ...r, becameJobId: "j1" })).toBe(false)
    // a quote that was archived brings its request back as Archived
    expect(requestOnList({ ...r, becameQuoteId: "q1", archivedAt: new Date() })).toBe(true)
  })
})
