import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import { EMPTY_QUOTE, canSend, channelProblem, customLine, depositAmount, lineFromService, priceBook, stepProblem, subtotalOf, taxOf, totalOf, type QuoteCustomer } from "./quote-flow-model"

const amy: QuoteCustomer = { id: "c1", name: "Amy Reyes", first: "Amy", phone: "(303) 555-0101", email: "amy@example.com", street: "3 Coal Creek Dr", town: "Erie", onFile: true }
const turnOn = SERVICE_LIST.find((s) => s.price !== undefined && s.kind === "turn-on")!

describe("the field quote is the office quote", () => {
  it("a catalogue line is priced by the zone count, the way the catalogue prices it", () => {
    const six = lineFromService(turnOn, turnOn.includedZones ?? 6, "a")
    const more = lineFromService(turnOn, (turnOn.includedZones ?? 6) + 3, "b")
    expect(more.amount - six.amount).toBe(3 * (turnOn.extraZonePrice ?? 0))
  })
  it("a quoted service is an unpriced line, and a custom line keeps quantity and description", () => {
    const quoted = SERVICE_LIST.find((s) => s.price === undefined && s.kind !== "consult")!
    expect(lineFromService(quoted, 8, "q").amount).toBe(0)
    expect(customLine("c", " Valve ", 35, 2, " MP rotator ")).toEqual({ id: "c", name: "Valve", amount: 35, quantity: 2, description: "MP rotator" })
    expect(subtotalOf([customLine("c", "Valve", 35, 2)])).toBe(70)
  })
  it("tax follows the settings per line, and is nothing while nothing is collected", () => {
    const lines = [{ ...customLine("a", "Valve", 100), taxable: true }, customLine("b", "Labor", 100)]
    expect(taxOf(lines)).toBe(0)
    expect(taxOf(lines, { collectsSalesTax: true, salesTaxPercent: 8 })).toBe(8)
    expect(totalOf(lines, { collectsSalesTax: true, salesTaxPercent: 8 })).toBe(208)
  })
  it("each step says what stops it, in the office's words", () => {
    expect(stepProblem("customer", EMPTY_QUOTE)).toBe("Choose a customer.")
    expect(stepProblem("lines", { ...EMPTY_QUOTE, customer: amy })).toBe("Add a line.")
    const d = { ...EMPTY_QUOTE, customer: amy, lines: [customLine("a", "Repair", 145)] }
    expect(stepProblem("details", { ...d, deposit: { mode: "dollars", value: "500" } })).toMatch(/cannot be more than the total/)
    expect(depositAmount({ ...d, deposit: { mode: "percent", value: "50" } })).toBe(73)
  })
  it("the channel is kept to what the customer has", () => {
    const d = { ...EMPTY_QUOTE, customer: { ...amy, email: undefined }, lines: [customLine("a", "Repair", 145)] }
    expect(channelProblem({ ...d, channel: "email" })).toBe("No email on file")
    expect(channelProblem({ ...d, channel: "both" })).toBe("No email on file")
    expect(canSend({ ...d, channel: "text" })).toBe(true)
    expect(canSend({ ...d, channel: "email" })).toBe(false)
  })
  it("the price book is the catalogue, consultations left out", () => {
    expect(priceBook().every((s) => s.kind !== "consult")).toBe(true)
  })
})
