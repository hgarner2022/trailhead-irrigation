// The emails of requests and quotes that are NOT live (a declined quote, the thank-you after a request, the two notes to the office), on the live frame (src/emails/layout.ts). The live quote, reminder and approval are in src/emails/quote.ts. Prototypes: nothing sends them. Every sentence is built from a
import { dollars } from "../format"
import type { RenderedEmail } from "../types"
import { button, compose, summary } from "../layout"

export interface QuoteEmailData {
  origin: string
  firstName: string
  accountUrl: string
  /** "Q-2026-0007" */
  number: string
  /** "Christmas lights" */
  serviceName: string
  address: string
  /** the lines frozen in the quote */
  lines: { name: string; description?: string; amount: number }[]
  total: number
  /** whole dollars, only when the quote asks for one */
  deposit: number | null
  /** the deposit went through (an approved quote) */
  depositPaid?: boolean
  quoteUrl: string
}

// ---- the request ----------------------------------------------------------------------------------------------------------

export interface RequestReceivedData {
  origin: string
  firstName: string
  /** the service asked for, or empty for a plain question */
  serviceName: string
  address: string
  /** the person's own words */
  words: string
}

// ---- to the office ----------------------------------------------------------------------------------------------------------

export interface NewRequestStaffData {
  origin: string
  name: string
  service: string
  town: string
  phone: string
  email: string
  words: string
  requestId: string
}

/** To the owner and admins on every request. The existing alert email stays; this is the same note in the frame, with the person's words. */
export function newRequestStaffEmail(d: NewRequestStaffData): RenderedEmail {
  const out = compose({
    origin: d.origin,
    preheader: "Open it in the admin to make a job of it or archive it.",
    title: "New request",
    lead: `${d.name}${d.town ? ` in ${d.town}` : ""} asked${d.service ? ` about ${d.service}` : " a question"}.`,
    parts: [summary({ facts: [["Phone", d.phone || "None given"], ["Email", d.email || "None given"], ...(d.words ? [["They wrote", d.words] as [string, string]] : [])] }), button(`${d.origin}/admin/requests?request=${d.requestId}`, "Open it in the admin")],
    why: "A note for the Trailhead office.",
  })
  return { subject: `New request: ${d.name}${d.service ? `, ${d.service}` : ""}${d.town ? `, ${d.town}` : ""}`, ...out }
}

export interface QuoteDecidedStaffData {
  origin: string
  name: string
  number: string
  total: number
  deposit: number | null
  outcome: "approved" | "declined"
  jobPath: string
}

/** To the owner and admins when a customer approves or declines a quote. */
export function quoteDecidedStaffEmail(d: QuoteDecidedStaffData): RenderedEmail {
  const word = d.outcome === "approved" ? "approved" : "declined"
  const out = compose({
    origin: d.origin,
    preheader: "Open it in the admin.",
    title: `Quote ${word}`,
    lead: `${d.name} ${word} quote ${d.number}, ${dollars(d.total)}.`,
    parts: [summary({ facts: [["Quote", d.number], ["Total", dollars(d.total)], ...(d.deposit ? [["Deposit", d.outcome === "approved" ? `${dollars(d.deposit)} paid` : `${dollars(d.deposit)} asked for`] as [string, string]] : [])] }), button(`${d.origin}${d.jobPath}`, "Open it in the admin")],
    why: "A note for the Trailhead office.",
  })
  return { subject: `${d.name} ${word} quote ${d.number}, ${dollars(d.total)}`, ...out }
}
