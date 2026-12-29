import { formatPhone } from "@/lib/format/contact"
import type { QuoteOutType } from "@/api/v1/quotes/schemas"
import type { RequestOutType } from "@/api/v1/requests/schemas"
import type { EventOutType } from "@/api/v1/events/schemas"
import type { RequestPhotoOutType } from "@/api/v1/photos/schemas"
import type { PhotoItem } from "@/lib/photos/types"
import type { ApprovedJob, Channel, Deposit, DepositInput, QuoteLine, QuoteRecord } from "@/app/(admin)/admin/_screens/design/quotes/quote-model"
import type { ArchiveReason, KnownCustomer, QuoteArchiveReason, RequestData } from "@/app/(admin)/admin/_screens/design/requests/request-model"
import { SERVICE_CHOICES, type JobChoice, type ServicePick } from "@/app/(admin)/admin/_screens/design/requests/request-catalogue"
import { CATALOGUE } from "@/lib/booking/services"
import { withoutBand } from "@/lib/jobs/lines"
import { SERVICES } from "@/lib/services"

// The live Requests and Quotes read the API's own shapes (`RequestOut`, `QuoteOut`) and hand the reviewed screens what they were built on (`RequestData`, `QuoteRecord`). This is the
// one place that translates, in both directions, and it is pure: no database, no React. A quote's number is its display id on the screens (a chip says "Q-2026-0007" and links
// by number); the real id travels beside it, in `QuoteView`, and is what every action sends.

/** The API's reason words and the screens' words (the archive dialogs list the screens' words). */
const REASON_WORDS: Record<string, string> = { spam: "Spam", "question-answered": "Question answered", "not-a-fit": "Not a fit", duplicate: "Duplicate", "no-answer": "No answer" }
export const reasonWords = (reason: string): ArchiveReason => (REASON_WORDS[reason] ?? reason) as ArchiveReason
export const reasonKey = (words: string): string => Object.entries(REASON_WORDS).find(([, w]) => w === words)?.[0] ?? words.toLowerCase().replace(/\s+/g, "-")
export type ArchiveReasonKey = "spam" | "question-answered" | "not-a-fit" | "duplicate" | "no-answer"

/** A calendar day ("2026-12-09") as the moment the screens format it from: noon UTC, so Mountain time never reads the day before. */
export const dayAt = (day: string): string => `${day}T12:00:00Z`

const when = (events: readonly Pick<EventOutType, "kind" | "at">[], kind: string): string | undefined => events.find((e) => e.kind === kind)?.at

/** A request's photo as the Photos block reads it: staff view, the customer's own ("Added when booked" when they sent it with the request), never removable from here. */
export const requestPhotoItem = (p: RequestPhotoOutType): PhotoItem => ({
  id: p.id, visitId: "", jobId: "", customerId: "", url: p.url, contentType: p.contentType, bytes: p.bytes, addedBy: p.addedBy, addedByName: p.addedByName,
  byCustomer: p.byCustomer, shownToCustomer: false, checklistItemId: null, canRemove: false, createdAt: p.createdAt, addedAtBooking: p.byCustomer, fromRequest: true,
})

/** A request as the Requests screens read it. `events` are the request's own (for the moments it was archived or became a quote), `quoteNumber` the number of the quote it became, `photos` what it carries. */
export function requestDataOf(r: RequestOutType, o: { events?: readonly Pick<EventOutType, "kind" | "at">[]; quoteNumber?: string; photos?: readonly RequestPhotoOutType[] } = {}): RequestData {
  const events = o.events ?? []
  return {
    id: r.id,
    receivedAt: r.receivedAt,
    source: r.source,
    first: r.firstName,
    last: r.lastName ?? "",
    phone: formatPhone(r.phone),
    email: r.email ?? "",
    contact: r.contact,
    street: r.street ?? "",
    town: r.town ?? "",
    service: r.serviceName ?? "",
    words: r.words ?? "",
    photos: (o.photos ?? []).map(requestPhotoItem),
    seen: r.state !== "new",
    ...(r.becameQuoteId ? { becameQuote: { quoteId: o.quoteNumber ?? r.becameQuoteId, customerId: r.customerId ?? "", at: when(events, "request.became-quote") ?? r.receivedAt } } : {}),
    ...(r.becameJobId ? { becameJob: { jobId: r.becameJobId, customerId: r.customerId ?? "", at: when(events, "request.became-job") ?? r.receivedAt } } : {}),
    ...(r.state === "archived" && r.archiveReason ? { archived: { reason: reasonWords(r.archiveReason), at: when(events, "request.archived") ?? r.receivedAt } } : {}),
  }
}

/** The backend services behind a choice of "What is this for?" (a service sold by zone band has one per band). */
const keysOf = (choiceKey: string): readonly string[] => CATALOGUE.find((e) => e.key === choiceKey)?.serviceKeys ?? []

/** A choice's name: the catalogue's own short one, until the office gives the service another name in Settings. */
const choiceName = (short: string, row: { key: string; name: string }) => (SERVICES[row.key]?.name === row.name ? short : withoutBand(row.name))

/**
 * What the live Create job dialog's "What is this for?" offers: the prototype's own choices (the booking catalogue's services), kept only when Settings has the service active, each with the
 * backend service a job is made for (a service sold by zone band: its first active band) and whether that service has a set price, then the services added in Settings, by name, as New job
 * lists them. `requests.createJob` decides the same way.
 */
export function jobChoicesOf(services: readonly { key: string; name: string; active: boolean; price: number | null }[]): JobChoice[] {
  const known = SERVICE_CHOICES.flatMap((c) => {
    const row = keysOf(c.key).map((k) => services.find((s) => s.key === k && s.active)).find(Boolean)
    return row ? [{ key: c.key, name: choiceName(c.name, row), serviceKey: row.key, priced: row.price !== null }] : []
  })
  const added = services.filter((s) => s.active && !(s.key in SERVICES)).map((s) => ({ key: s.key, name: s.name, serviceKey: s.key, priced: s.price !== null }))
  return [...known, ...added.sort((a, b) => a.name.localeCompare(b.name))]
}

/** Where the picker starts for a request that carries a catalogue service key: that service's choice. A request with none starts from its name (the dialog reads it), or empty. */
export function requestPickOf(r: Pick<RequestOutType, "serviceKey">): ServicePick | undefined {
  const choice = r.serviceKey ? SERVICE_CHOICES.find((c) => keysOf(c.key).includes(r.serviceKey!)) : undefined
  // a service added in Settings is its own choice
  const key = choice?.key ?? (r.serviceKey && !(r.serviceKey in SERVICES) ? r.serviceKey : undefined)
  return key ? { key, other: "" } : undefined
}

/** The customers a request is matched against (by email or phone, and by address). */
export function knownCustomersOf(clients: readonly { id: string; firstName: string; lastName?: string; email?: string; phone?: string; address?: string; town?: string }[]): KnownCustomer[] {
  return clients.map((c) => ({ id: c.id, name: [c.firstName, c.lastName].filter(Boolean).join(" "), email: c.email ?? "", phone: c.phone ?? "", street: [c.address, c.town].filter(Boolean).join(", ") }))
}

/** Who the quote is for and where: what the page's customer card and the messages' words read. */
export interface QuoteParty {
  customerName: string
  first: string
  phone: string
  email: string
  street: string
  town: string
}

/** The channel the API sends a quote by: the customer's mobile, else their email. */
export const quoteChannel = (p: Pick<QuoteParty, "phone" | "email">): Channel => (p.phone ? "text" : "email")

/** A Draft's deposit as the Quote editor holds it (what was typed: dollars or a percent), or undefined for none. */
export const depositDraftOf = (d: QuoteOutType["deposit"]): DepositInput | undefined => (d ? (d.percent !== null ? { mode: "percent", value: String(d.percent) } : { mode: "dollars", value: String(d.amount) }) : undefined)

/** A sent quote's deposit as the screens read it: the fixed dollars, the percent it was typed as, and how it was paid once it was (a refund reads from the day it was paid: the screens show only that it was refunded). */
export function depositOfQuoteOut(d: QuoteOutType["deposit"]): Deposit | undefined {
  if (!d) return undefined
  const on = d.paid?.paidOn ? dayAt(d.paid.paidOn) : ""
  return { amount: d.amount, ...(d.percent !== null ? { percent: d.percent } : {}), ...(d.paid ? { paid: { how: d.paid.how, ...(d.paid.reference ? { reference: d.paid.reference } : {}), on, ...(d.paid.refunded ? { refundedOn: on || "refunded" } : {}) } } : {}) }
}

/** What the API takes for a deposit typed in the Quote editor: null for none, whole dollars or a percent. Only a deposit the editor accepts is given (`depositOf` says what is wrong with the rest). */
export function depositForApi(input: DepositInput | undefined): { amount: number } | { percent: number } | null {
  if (!input || input.mode === "none") return null
  const n = Number(input.value.trim())
  return input.mode === "percent" ? { percent: n } : { amount: n }
}

/** A quote as the Quote screens read it. `numberOf` turns a quote id into its number (the revision links), `events` are the quote's own (its reminders). */
export function quoteRecordOf(q: QuoteOutType, p: QuoteParty, o: { numberOf?: (id: string) => string | undefined; events?: readonly Pick<EventOutType, "kind" | "at">[] } = {}): QuoteRecord {
  const numberOf = o.numberOf ?? (() => undefined)
  const lines: QuoteLine[] = q.lines.map((l, i) => ({ id: `l${i}`, name: l.name, ...(l.description ? { description: l.description } : {}), amount: l.unitPrice, ...(l.quantity > 1 ? { quantity: l.quantity } : {}) }))
  const replaces = q.replacesQuoteId ? numberOf(q.replacesQuoteId) : undefined
  const replacedBy = q.replacedByQuoteId ? numberOf(q.replacedByQuoteId) : undefined
  const draftDeposit = q.state === "draft" ? depositDraftOf(q.deposit) : undefined
  const deposit = q.state === "draft" ? undefined : depositOfQuoteOut(q.deposit)
  return {
    id: q.number,
    customerId: q.customerId,
    customer: p.customerName,
    first: p.first,
    phone: formatPhone(p.phone),
    email: p.email,
    contact: p.phone && p.email ? "both" : p.phone ? "text" : "email",
    service: q.serviceName,
    street: p.street,
    town: p.town,
    ...(q.requestId ? { requestId: q.requestId } : {}),
    createdBy: q.createdBy,
    ...(q.words ? { words: q.words } : {}),
    lines,
    total: q.total,
    ...(draftDeposit ? { depositDraft: draftDeposit } : {}),
    ...(deposit ? { deposit } : {}),
    createdOn: dayAt(q.createdOn),
    ...(q.sentOn ? { sentOn: dayAt(q.sentOn) } : {}),
    ...(q.sentVia ? { sentVia: q.sentVia } : {}),
    state: q.state,
    ...(q.decidedOn ? { decidedOn: dayAt(q.decidedOn) } : {}),
    ...(q.outcome ? { decidedBy: q.decidedBy === "customer" ? ("customer" as const) : ("Ryan" as const) } : {}),
    reminders: (o.events ?? []).filter((e) => e.kind === "quote.reminded").map((e) => ({ at: e.at, via: quoteChannel(p) })),
    ...(replaces ? { replaces } : {}),
    ...(replacedBy ? { replacedBy } : {}),
    ...(q.archiveReason && q.archivedAt ? { archived: { reason: reasonWords(q.archiveReason) as QuoteArchiveReason, on: q.archivedAt } } : {}),
    ...(q.jobId ? { jobId: q.jobId } : {}),
    history: [],
    ...(q.quoteUrl ? { pageUrl: q.quoteUrl } : {}),
  }
}

/** The job a quote became, as the quote's Job card reads it: its total and whether it was canceled. */
export function approvedJobOf(quote: QuoteRecord, job: { id: string; total: number; status: string }): ApprovedJob {
  return {
    jobId: job.id,
    quoteId: quote.id,
    customerId: quote.customerId,
    customer: quote.customer,
    first: quote.first,
    phone: quote.phone,
    email: quote.email,
    contact: quote.contact,
    service: quote.service,
    street: quote.street,
    town: quote.town,
    lines: [],
    approvedTotal: job.total,
    soldOn: quote.decidedOn ?? quote.createdOn,
    decidedBy: quote.decidedBy ?? "Ryan",
    ...(job.status === "cancelled" ? { canceled: true } : {}),
    history: [],
  }
}

/** What a line carries that the screen does not draw: whether it is taxed and the catalogue service it is for. Kept by the line's id, so an edit never drops it. */
export type LineMeta = Record<string, { taxable: boolean; serviceKey?: string | null }>

export const lineMetaOf = (q: Pick<QuoteOutType, "lines">): LineMeta => Object.fromEntries(q.lines.map((l, i) => [`l${i}`, { taxable: l.taxable, serviceKey: l.serviceKey ?? null }]))

/** The lines the API takes from the screen's lines: the canceled ones are left out, and a line keeps its tax flag and its service. */
export function linesForApi(lines: readonly QuoteLine[], meta: LineMeta = {}): { name: string; description: string | null; quantity: number; unitPrice: number; taxable: boolean; serviceKey?: string | null }[] {
  return lines
    .filter((l) => !l.canceled)
    .map((l) => ({ name: l.name, description: l.description ?? null, quantity: l.quantity ?? 1, unitPrice: l.amount, taxable: meta[l.id]?.taxable ?? false, ...(meta[l.id]?.serviceKey ? { serviceKey: meta[l.id]!.serviceKey } : {}) }))
}
