// "Send a quote" in the field, pure (Hannah, Dec 1 2026: a field quote is the SAME quote the office makes). It builds the office's own `QuoteRecord` shape (design/quotes/quote-model.ts: lines with name, description, quantity and
// price of one; a deposit as none, dollars or a percent frozen as dollars; send by text, email or both; Draft then Sent) so there is one quote, one number, one customer page. Four steps: Customer, Lines, Details, Review. Nothing
// here is the field's own: the price book is the catalogue (`SERVICE_LIST`, `serviceCost` by zone), the deposit rule is `depositOf`, the tax rule is `lineTax`. What the office quote does NOT have (a discount, optional lines, a valid-until
// day, a message to the customer, photos, internal notes) is left out here too and listed in docs/plans/2026-12-01-field-flows.md.
import { SERVICE_LIST, serviceCost, type ServiceDef } from "@/lib/services"
import { lineTax, NO_TAX, type TaxRule } from "@/lib/jobs/tax"
import { depositOf, type DepositInput } from "../design/quotes/quote-deposit"
import type { Channel, QuoteLine } from "../design/quotes/quote-model"

export type QuoteStep = "customer" | "lines" | "details" | "review"
export const QUOTE_STEPS: readonly QuoteStep[] = ["customer", "lines", "details", "review"]
export const STEP_TITLE: Record<QuoteStep, string> = { customer: "Customer", lines: "Lines", details: "Deposit", review: "Quote" }

export interface QuoteCustomer {
  id: string
  name: string
  first: string
  phone?: string
  email?: string
  street: string
  town: string
  /** the property is already on file (an "On file" mark), or typed now */
  onFile: boolean
}

export interface DraftLine extends QuoteLine {
  taxable?: boolean
}

export interface QuoteDraft {
  customer?: QuoteCustomer
  zones: number
  lines: DraftLine[]
  deposit: DepositInput
  /** "A line after the words, if you want one" (the office's send note) */
  note: string
  channel: Channel
}

export const EMPTY_QUOTE: QuoteDraft = { zones: 8, lines: [], deposit: { mode: "none", value: "" }, note: "", channel: "text" }

/** The services the field's price book offers: every catalogue service that is not off, a priced one first (its price follows the zone count), quoted ones with no price. */
export const priceBook = (list: readonly ServiceDef[] = SERVICE_LIST): ServiceDef[] => list.filter((s) => s.active !== false && s.kind !== "consult")

/** One catalogue service as a line, priced by zones; a quoted service is an unpriced line (amount 0). */
export function lineFromService(s: ServiceDef, zones: number, id: string): DraftLine {
  return { id, name: s.name, description: s.description || undefined, amount: serviceCost(s, zones) ?? 0, ...(s.taxable ? { taxable: true } : {}) }
}

export const customLine = (id: string, name: string, amount: number, quantity = 1, description?: string): DraftLine => ({ id, name: name.trim(), amount, ...(quantity > 1 ? { quantity } : {}), ...(description?.trim() ? { description: description.trim() } : {}) })

export const lineSum = (l: QuoteLine) => l.amount * (l.quantity ?? 1)
export const subtotalOf = (lines: readonly QuoteLine[]) => lines.reduce((n, l) => n + lineSum(l), 0)
export function taxOf(lines: readonly DraftLine[], rule: TaxRule = NO_TAX): number {
  return lines.reduce((n, l) => n + lineTax({ quantity: l.quantity ?? 1, unitPrice: l.amount, taxable: Boolean(l.taxable) }, rule), 0)
}
export const totalOf = (lines: readonly DraftLine[], rule: TaxRule = NO_TAX) => subtotalOf(lines) + taxOf(lines, rule)

/** What stops a step from going on, in the office's words, or "". */
export function stepProblem(step: QuoteStep, d: QuoteDraft, rule: TaxRule = NO_TAX): string {
  if (step === "customer") return d.customer ? "" : "Choose a customer."
  if (step === "lines") return d.lines.length === 0 ? "Add a line." : ""
  if (step === "details") return depositOf(totalOf(d.lines, rule), d.deposit).problem
  return ""
}

export const channelsFor = (c?: QuoteCustomer): { text: boolean; email: boolean } => ({ text: Boolean(c?.phone), email: Boolean(c?.email) })

/** The channel is kept to what the customer has: no mobile number or no email falls back to the other. */
export function channelProblem(d: QuoteDraft): string {
  const has = channelsFor(d.customer)
  if (d.channel === "text" && !has.text) return "No mobile number on file"
  if (d.channel === "email" && !has.email) return "No email on file"
  if (d.channel === "both" && !(has.text && has.email)) return !has.text ? "No mobile number on file" : "No email on file"
  return ""
}

export const canSend = (d: QuoteDraft, rule: TaxRule = NO_TAX) => QUOTE_STEPS.every((s) => !stepProblem(s, d, rule)) && !channelProblem(d)

/** The deposit as the office freezes it: whole dollars, or none. */
export const depositAmount = (d: QuoteDraft, rule: TaxRule = NO_TAX) => depositOf(totalOf(d.lines, rule), d.deposit).amount

export const nextStep = (s: QuoteStep): QuoteStep => QUOTE_STEPS[Math.min(QUOTE_STEPS.indexOf(s) + 1, QUOTE_STEPS.length - 1)]!
export const prevStep = (s: QuoteStep): QuoteStep => QUOTE_STEPS[Math.max(QUOTE_STEPS.indexOf(s) - 1, 0)]!
