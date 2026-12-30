import type { Company, VisitFacts } from "./format"

export type { VisitFacts }

export interface RenderedEmail {
  subject: string
  text: string
  html: string
}

/** What every customer message carries: where links point, who it is for, and the two links to the customer's Trailhead account. */
export interface Base {
  origin: string
  firstName: string
  /** the Trailhead account page, plain (for a text) */
  accountUrl: string
  /** the account behind the sign-in page with the customer's email filled in, so the button lands signed out people on a pre-filled form */
  signInUrl: string
  /** the business's details (Settings, Company settings), laid on by `renderEmail` and the text sender at send time, never stored on a row; absent reads the seed */
  company?: Company
  /** the path of Book Online (`emailBookPath`), laid on by `renderEmail` at send time, never stored on a row; absent reads today's link */
  bookPath?: string
}

/** One line of a job as an email shows it: the name, what it came to, and quantity and unit price (whole dollars) for the "2 × $10" under the name. */
export interface EmailLine {
  name: string
  amount: number
  quantity?: number
  unitPrice?: number
}

export interface PurchaseConfirmationData extends Base {
  passNumber: string
  season: number
  town: string
  /** the street address of the property, for the "Where" row */
  address: string
  /** the signed URL of the pass card PNG */
  passImageUrl: string
  /** each visit on the pass: its charge, and its day with the window once it has one (else `fallback` says what happens) */
  visits: { kind: "turn-on" | "inspection" | "blowout"; name: string; amount: number; visit: VisitFacts | null; fallback: string; /** a visit with no day that holds a timing preference: the preference in the account's words ("Our recommended, mid October", `timingLine`); absent on a row queued before Dec 26 2026 and for a visit with no preference */ preference?: string; /** said when the day picked at checkout filled up before the card was saved */ note?: string }[]
  /** what was sold, one row per line, cancelled lines left out; `amount` is the line's total in whole dollars. Absent for a pass with no lines. */
  lines?: EmailLine[]
  /** the last four of the card on file, or null */
  cardLast4: string | null
  /** with no card on file: the link to add one (an office sale paid by card), else null and the customer pays at each visit */
  cardUpdateUrl?: string | null
}
export interface VisitData extends Base {
  visit: VisitFacts
}
export interface ReceiptData extends Base {
  /** how a payment the office recorded came: "check", "Venmo", "cash" */
  paidBy?: string | null
  amount: number
  /** what the payment was for, as a phrase after "your": "spring turn-on", "repair" */
  serviceName: string
  /** the street address of the property */
  address: string
  /** ISO day the money arrived */
  paidOn: string
  /** the receipt's own number, the payment id's short form ("R-1A2B3C4D") */
  number?: string
  /** the first name of the person on the visit, and the day it was done; absent for a payment on a job with no visit */
  who?: string | null
  day?: string | null
  /** the job's lines the receipt is for (a visit's, or an invoice's frozen ones), the lines before tax, the sales tax (0 when none) and what they come to; a row queued before these were carried has none and shows one line */
  lines?: EmailLine[]
  subtotal?: number
  tax?: number
  total?: number
  /** an invoice paid on the pay page: its number */
  invoiceNumber?: string
  /** "Visa ending 4242" or null */
  card: string | null
  /** the line that names the next visit */
  nextLine: string
  receiptUrl: string | null
  /** "What we did": the visit's checklist and the photos shared with the customer; left out when the invoice this paid left the report out, or the payment has no visit */
  report?: import("./visit-report").VisitReportData
}
/** An invoice the office sent: what it is for, the frozen lines, the tax, the total, the due day and the pay link. */
export interface InvoiceData extends Base {
  invoiceNumber: string
  /** what the invoice is for, as a phrase after "the": "repair", "spring turn-on and fall blowout" */
  visitName: string
  /** the street address of the property */
  address: string
  /** one row per frozen line; `amount` is the line's total in whole dollars */
  lines: EmailLine[]
  /** the first name of the person on the visit the invoice is for, and the day it was done; absent when the invoice covers no visit */
  who?: string | null
  day?: string | null
  /** the lines before tax: the table's Subtotal */
  amount: number
  /** 0 while no sales tax is collected; the email shows a tax line only when it is above zero */
  tax: number
  total: number
  /** ISO day */
  dueOn: string
  /** the signed pay link */
  payUrl: string
  /** the visit report (checklist, notes, photos), present when the invoice's `include_report` is on */
  report?: import("./visit-report").VisitReportData
}
/** A quote the office sent (or sent a reminder of, or the customer approved): the frozen lines, the total, the deposit when the quote asks for one, the number and the signed quote link. */
export interface QuoteData extends Base {
  /** "Q-2027-0007" */
  number: string
  /** what it is for, as a phrase: "Christmas lights" */
  serviceName: string
  /** the street address of the property */
  address: string
  /** one row per frozen line; `amount` is the line's total in whole dollars */
  lines: EmailLine[]
  /** the sales tax; its row shows only above zero (0 while no sales tax is collected) */
  tax?: number
  total: number
  /** whole dollars due when the customer approves; absent when the quote asks for none (and on every row queued before quotes had deposits) */
  deposit?: number
  /** the deposit arrived with the approval: the confirmation says it was received */
  depositPaid?: boolean
  /** the signed quote link */
  quoteUrl: string
}
export interface CardFailedData extends Base {
  amount: number | null
  /** null for a link request with no visit behind it */
  visitName: string | null
  /** "Visa ending 4242", or null when the brand is not known */
  card: string | null
  /** the street address of the visit; null for a link request */
  address: string | null
  updateUrl: string | null
}
export interface CardExpiringData extends Base {
  /** "Visa ending 4242", or null when the brand is not known */
  card: string | null
  /** the street address of the property */
  address?: string | null
  /** why: "expires in July 2027" or "was removed" */
  cardState: string
  /** dollars of visits still to come, 0 for none */
  left: number
  updateUrl: string | null
}
/** A visit the customer canceled from their account: what it was, where, the day it had (null when it had none) and the whole dollars already paid on its job (0 when nothing was paid). */
export interface VisitCancelledData extends Base {
  /** as a phrase after "your": "spring turn-on", "repair" */
  serviceName: string
  address: string
  day: string | null
  paid: number
  /** the first name of the person who was on the visit; the text opens with it */
  person?: string | null
  /** the signed link to the visit's page (`visitLinkUrl`) */
  visitUrl?: string
}
export interface CancelledData extends Base {
  season: number
  /** the street the pass was for, only when the customer still holds a pass at another home (which is still charged) */
  address?: string
}
export interface BookingConfirmationData extends Base {
  serviceName: string
  visit: VisitFacts
}
export interface NotClosedCrewData {
  origin: string
  /** the business's details, laid on at send time; absent reads the seed */
  company?: Company
  /** the visits whose day passed with no completion */
  visits: { customer: string; name: string; day: string; town: string }[]
}
export interface AdminAlertData {
  origin: string
  /** the business's details, laid on at send time; absent reads the seed */
  company?: Company
  title: string
  detail: string
  /** an admin page path, "/admin/passes" */
  path: string
}
export interface SignInData {
  origin: string
  url: string
  host: string
}
