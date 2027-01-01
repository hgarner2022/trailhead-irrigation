import type { z } from "zod"
import type { InvoiceRowOut } from "@/api/v1/invoices/schemas"
import type { RecordFact } from "@/components/blocks/RecordPanel"
import { statusLabel, type PillStatus } from "@/components/blocks/StatusPill"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE, fullName, money, shortDate, shortDay, writtenDate } from "@/lib/admin/format"
import type { AdminData, AdminPayment, Client, Consent, Message, Pass, SoldJob, Visit, Yard } from "@/lib/admin/types"
import { customerFactsOf } from "./customer-status-facts"
import { customerPhotosOf } from "./customer-photos"
import type { TimelineLine } from "@/lib/events/timeline"
import { formatPhone } from "@/lib/format/contact"
import { contactByOf, reachChannel } from "@/lib/customers/reach"
import { INVOICE_LIST_WORDS } from "@/lib/money/words"
import { STAGE_WORDS } from "@/lib/jobs/stage"
import { receiptNumber } from "@/emails/format"
import type { PillData } from "./design/job-fixtures"
import type { ConsentData, ConsentEventRow, CustomerBillingData, CustomerInvoiceRow, CustomerJobRow, CustomerPageData, CustomerPaymentRow, CustomerQuoteRow, EarlierSeason, MoneyWord, PassArea, PassHome, SeasonLink } from "./design/customer-types"
import { placeLine } from "@/lib/admin/properties"
import { currentPasses } from "@/lib/pass/current"
import { propertiesAtOf, propertyFacts, whereLine, withStreets } from "./customer-properties"
import { INVOICE_PILL } from "./invoices/invoices-model"
import { jobRows, type JobRow } from "./jobs-model"
import { cardOf, propertiesOf, unpaidOf } from "./customers-model"
import { cardWords, consentLine, seasonFacts } from "./passes-model"
import { dayOfVisit, timeWords } from "./visit-panel-model"

// The customer page's data on real data (docs/plans/2026-12-07-build-plan.md, stage 4): the pure mapping from what the API answers (the customer, their
// jobs, invoices, quotes, messages and story, as the admin's shaped data holds them) to the shape the reviewed page draws (`CustomerPageData`, the prototype's).
// No React, no I/O. Every word is one the prototype or the money words already use.

export type ApiInvoiceRow = z.infer<typeof InvoiceRowOut>
export interface ApiQuoteRow {
  id: string
  number: string
  state: "draft" | "sent" | "approved" | "declined" | "replaced" | "archived"
  serviceName: string
  total: number
  createdOn: string
}

/** A text of the customer's conversation as `conversations.get` answers it. */
export interface ApiReply {
  id: string
  direction: "in" | "out"
  body: string
  at: string
}

/** The customer's own texts as rows of the Messages card ("Replied by text"), the way the prototype's card lists them beside what we sent. */
export const repliesOf = (customerId: string, replies: readonly ApiReply[]): Message[] =>
  replies.filter((r) => r.direction === "in").map((r) => ({ id: r.id, clientId: customerId, channel: "sms", kind: "note", body: r.body, at: r.at, status: "delivered", direction: "in" }))

export interface CustomerPageInput {
  /** the customer's row in the admin's shaped data */
  client: Client
  /** the shaped data (the customer's jobs, visits, passes and messages are taken from it) */
  data: AdminData
  /** ISO datetime */
  today: string
  invoices: readonly ApiInvoiceRow[]
  quotes: readonly ApiQuoteRow[]
  /** the customer's conversation in the shared inbox (`conversations.get`): only their own texts to us are taken, ours are already in the shaped data */
  replies?: readonly ApiReply[]
  /** when the customer was added, ISO */
  createdAt: string
  /** a technician: no money, no card, no unpaid total */
  tech: boolean
  /** `customers.get`'s `deletable`: the customer has nothing yet, so the page offers Delete customer */
  deletable?: boolean
}

const STAGE_TONE: Record<JobRow["stage"], PillStatus> = { "needs-a-quote": "needs-a-day", quoted: "pending", open: "scheduled", done: "done", cancelled: "cancelled" }
const MONEY_WORD: Record<string, string> = { owed: "Unpaid", "bill-sent": "Invoice sent", overdue: "Past due", paid: "Paid", failed: "Failed", refunded: "Refunded" }
const SOURCE_WORDS: Record<Consent["source"], string> = { checkout: "Website", form: "Website", admin: "Office", account: "Account" }
const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: TIME_ZONE })

const dollars = (n: number) => money(n)

/** "tel:+19705550123" from a stored number. */
export const telOf = (phone: string | undefined): string => (phone ? `tel:${phone.startsWith("+") ? phone : `+1${phone.replace(/\D/g, "").replace(/^1/, "")}`}` : "")

/** The consent card's data: what was agreed, each marketing channel with its source and date, and every record newest first. */
export function consentOf(client: Pick<Client, "consent" | "consentHistory" | "phone" | "email" | "contactBy">): ConsentData {
  const history = client.consentHistory ?? (client.consent ? [client.consent] : [])
  const terms = history.find((c) => c.termsAcceptedAt)
  const now = client.consent
  const channel = (c: "email" | "sms") => {
    const on = Boolean(now?.marketingOptIn && now.marketingChannels.includes(c))
    return on && now ? { on, note: `Opted in ${shortDate(now.recordedAt, TIME_ZONE)}, ${SOURCE_WORDS[now.source].toLowerCase()}` } : { on }
  }
  return {
    agreed: terms?.termsAcceptedAt ? `Agreed ${writtenDate(terms.termsAcceptedAt, TIME_ZONE)}${terms.termsVersion ? `, terms ${terms.termsVersion}` : ""}` : "",
    email: channel("email"),
    text: channel("sms"),
    contactBy: contactByOf(client),
    history: history.map((c, i): ConsentEventRow => ({ id: `consent-${i}`, on: shortDate(c.recordedAt, TIME_ZONE), what: consentLine(c), source: SOURCE_WORDS[c.source], who: c.source === "admin" ? "Office" : "The customer" })),
  }
}

const paymentHow = (p: AdminPayment): string => {
  if (p.method === "check") return p.reference ? `Check ${p.reference}` : "Check"
  if (p.method === "venmo") return p.reference ? `Venmo ${p.reference}` : "Venmo"
  if (p.method === "cash") return "Cash"
  return p.method === "card_on_file" ? "Card, kept on file" : "Card"
}

/** Every payment of the customer's jobs, a refund as a negative row under the payment it reverses, newest first by the page. */
export function paymentRowsOf(jobs: readonly SoldJob[], titles: ReadonlyMap<string, string>, invoices: readonly ApiInvoiceRow[], tech: boolean): CustomerPaymentRow[] {
  if (tech) return []
  const all = jobs.flatMap((j) => (j.payments ?? []).map((p) => ({ p, job: j })))
  const refunded = new Set(all.filter(({ p }) => p.refundsPaymentId && p.status === "succeeded").map(({ p }) => p.refundsPaymentId!))
  return all
    .filter(({ p }) => p.status === "succeeded")
    .map(({ p, job }): CustomerPaymentRow => {
      const day = p.paidOn ?? ""
      const refund = Boolean(p.refundsPaymentId)
      return {
        id: p.id,
        receipt: receiptNumber(p.id),
        date: day ? shortDate(day) : "",
        sortDay: day,
        jobId: job.id,
        jobName: titles.get(job.id) ?? "Job",
        how: paymentHow(p),
        amount: refund ? `-${dollars(Math.abs(p.amount))}` : dollars(p.amount),
        ...(refund ? { refund: true, refundOf: p.refundsPaymentId! } : {}),
        ...(!refund && refunded.has(p.id) ? { refunded: true } : {}),
        ...(invoices.find((i) => i.jobId === job.id && i.status === "paid") && !refund ? { invoiceId: invoices.find((i) => i.jobId === job.id && i.status === "paid")!.id } : {}),
      }
    })
    .filter((r) => r.amount !== "$0")
}

const invoiceRowOf = (i: ApiInvoiceRow): CustomerInvoiceRow => ({
  id: i.id,
  number: i.number,
  jobId: i.jobId,
  jobName: i.jobName,
  amount: dollars(i.amount),
  sent: shortDate(i.sentOn),
  due: shortDate(i.dueOn),
  status: INVOICE_PILL[i.status].pill,
  statusLabel: INVOICE_LIST_WORDS[i.status],
  sortDay: i.sentOn,
})

// one wording for a visit's time across the office: the visit panel's ("9 to 10 am", "Any time")
const timeOf = (v: Visit): string => timeWords(v) || "Any time"

/** The job rows of the table: open work first, each with its next or last day, who has it, its stage and what has happened to the money. */
/** `hasCard`: the customer has a card on file. With none, nothing says a pass is charged by itself. */
export function jobTableRows(rows: readonly JobRow[], visits: readonly Visit[], today: string, hasCard = false): CustomerJobRow[] {
  const day = dayOf(today, TIME_ZONE)
  return rows.map((r): CustomerJobRow => {
    const mine = visits.filter((v) => v.jobId === r.id && v.status !== "cancelled" && !v.skipped)
    const ahead = mine.filter((v) => v.status !== "completed").sort((a, b) => (dayOfVisit(a) ?? "9").localeCompare(dayOfVisit(b) ?? "9"))[0]
    const last = mine.filter((v) => v.status === "completed").sort((a, b) => (dayOfVisit(b) ?? "").localeCompare(dayOfVisit(a) ?? ""))[0]
    const shown = r.stage === "open" ? (ahead ?? last) : (last ?? ahead)
    const shownDay = shown ? dayOfVisit(shown) : undefined
    const open = r.stage === "open" || r.stage === "needs-a-quote" || r.stage === "quoted"
    const word = r.money === "not-yet" ? null : MONEY_WORD[r.money]!
    const money: MoneyWord | null = word ? { word, ...(r.money === "bill-sent" && r.billDue ? { note: `due ${shortDate(r.billDue)}` } : r.money === "overdue" && r.billDue ? { note: `since ${shortDate(r.billDue)}`, tone: "past-due" as const } : r.money === "failed" ? { tone: "failed" as const } : {}) } : null
    return {
      id: r.id,
      name: r.title,
      open,
      sortDay: shownDay ?? r.soldOn ?? "",
      ...(shown && shownDay ? { day: { iso: shownDay, label: shortDate(shownDay), time: shown.status === "completed" ? "Complete" : timeOf(shown), stops: 1 } } : {}),
      ...(shown?.personName ? { who: shown.personName } : {}),
      status: STAGE_TONE[r.stage],
      statusLabel: STAGE_WORDS[r.stage],
      money,
      ...(r.kind === "pass" && r.stage === "open" && day && hasCard ? { note: "Charged after each visit" } : {}),
    }
  })
}

/**
 * What the page's Collect payment takes: the invoice still out (past due first, as the band names it), else the oldest job that is complete and unpaid with no invoice.
 * One at a time: once it is paid the page is read again and offers the next one, if any.
 */
export function collectOf(open: ApiInvoiceRow | undefined, rows: readonly JobRow[]): CustomerPageData["collect"] {
  if (open && open.balance > 0) return { jobId: open.jobId, jobName: open.jobName, unpaid: open.balance, invoice: { id: open.id, number: open.number } }
  const owed = rows.filter((r) => r.stage !== "cancelled" && r.owed > 0 && r.money !== "bill-sent" && r.money !== "overdue").sort((a, b) => (a.soldOn ?? "").localeCompare(b.soldOn ?? ""))[0]
  return owed ? { jobId: owed.id, jobName: owed.title, unpaid: owed.owed } : undefined
}

/**
 * The prototype's "Renewed from" and "Renewed as" on the Season Pass card: the season a pass carried on from (its job's `renews_job_id`) and the season that carried
 * on from it, each only when that pass is the customer's and on the page.
 */
export function seasonLinksOf(passes: readonly Pass[], jobs: readonly Pick<SoldJob, "id" | "renewsJobId">[]): { from: (id: string) => SeasonLink | undefined; as: (id: string) => SeasonLink | undefined } {
  const link = (id: string | undefined): SeasonLink | undefined => {
    const p = id ? passes.find((x) => x.id === id) : undefined
    return p ? { season: p.season, number: p.number, jobId: p.id } : undefined
  }
  return {
    from: (id) => link(jobs.find((j) => j.id === id)?.renewsJobId),
    as: (id) => link(jobs.find((j) => j.renewsJobId === id && passes.some((p) => p.id === j.id))?.id),
  }
}

/** The customer page of one customer, from the shaped data and the API's invoices and quotes. */
export function customerPageOf({ client, data, today, invoices, quotes, replies = [], createdAt, tech, deletable }: CustomerPageInput): CustomerPageData {
  const day = dayOf(today, TIME_ZONE)
  const visits = data.visits.filter((v) => v.clientId === client.id)
  const properties = propertiesAtOf(propertiesOf(client, data.passes), visits)
  const property = properties[0]
  const card = cardOf(client, data.passes)
  const soldJobs = (data.jobs ?? []).filter((j) => j.customerId === client.id)
  const mineRows = jobRows(data, today).filter((j) => j.customerId === client.id)
  const titles = new Map(mineRows.map((r) => [r.id, r.title]))
  const passes = data.passes.filter((p) => p.clientId === client.id && p.status !== "pending").sort((a, b) => b.season - a.season)
  // One pass per home (Hannah, Dec 30 2026): with passes for more than one, each says its street and every home's current one is on the page.
  const homes = properties.map((p) => p.id)
  const manyHomes = new Set(passes.map((p) => p.propertyId)).size > 1
  const at = (p: Pass) => (manyHomes ? { at: placeLine(client, p.propertyId) } : {})
  const current = currentPasses(passes, { homes, activeFirst: true })
  const pass: Pass | undefined = current[0]
  // a home with no active pass may still be sold one, though another has its own
  const sellPass = properties.length > 1 && Boolean(pass?.propertyId) && homes.some((h) => !current.some((p) => p.propertyId === h && p.status === "active"))
  const name = fullName(client.firstName, client.lastName)
  const street = client.address ?? property?.address ?? ""
  const town = client.town || property?.town || ""
  const jobs = withStreets(jobTableRows(mineRows, visits, today, Boolean(card)), soldJobs, client)

  const unpaidNow = tech ? 0 : unpaidOf(soldJobs, visits)
  const live = soldJobs.filter((j) => j.status !== "cancelled")
  const total = live.reduce((s, j) => s + (j.money?.total ?? 0), 0)
  const paid = live.reduce((s, j) => s + (j.money?.paid ?? 0), 0)
  const outInvoices = invoices.filter((i) => i.status === "sent" || i.status === "past-due").sort((a, b) => (a.status === "past-due" ? 0 : 1) - (b.status === "past-due" ? 0 : 1) || b.sentOn.localeCompare(a.sentOn))
  const open = outInvoices[0]
  const failed = mineRows.some((r) => r.money === "failed")
  const collect = tech ? undefined : collectOf(open, mineRows)
  const pastDue = outInvoices.some((i) => i.status === "past-due")
  const billing: CustomerBillingData = {
    line: pastDue ? `Past due since ${shortDate(outInvoices.filter((i) => i.status === "past-due").map((i) => i.dueOn).sort()[0]!)}` : unpaidNow > 0 ? `${dollars(unpaidNow)} unpaid` : total > 0 && paid >= total ? "Paid in full" : "Not billed yet",
    ...(unpaidNow === 0 && total > 0 && paid >= total ? { settled: "paid" as const } : {}),
    tone: pastDue ? "past-due" : failed ? "failed" : "plain",
    total: dollars(total),
    paid: dollars(paid),
    unpaid: dollars(unpaidNow),
    ...(card ? { card: { brand: card.brand ? card.brand.charAt(0).toUpperCase() + card.brand.slice(1) : "Card", last4: card.last4, expires: card.expires ? `${card.expires.slice(5, 7)}/${card.expires.slice(2, 4)}` : "", stripeUrl: "" } } : {}),
    payments: paymentRowsOf(soldJobs, titles, invoices, tech),
    invoices: tech ? [] : invoices.map(invoiceRowOf),
  }

  const { status, statusFacts, nextVisit } = customerFactsOf({ rows: mineRows, visits, pass, today, archivedAt: client.archivedAt })

  const { from, as } = seasonLinksOf(passes, soldJobs)
  const earlier: EarlierSeason[] = passes.filter((p) => !current.includes(p)).map((p) => ({ season: p.season, number: p.number, jobId: p.id, state: statusLabel(p.status), ...at(p), ...(as(p.id) ? { renewedAs: as(p.id)! } : {}) }))
  const homeOf = (p: Pass): PassHome => ({ jobId: p.id, pass: { ...p, ...at(p) }, facts: seasonFacts(p, undefined, false) as RecordFact[], card: cardWords(p), ...(from(p.id) ? { renewedFrom: from(p.id)! } : {}), ...(as(p.id) ? { renewedAs: as(p.id)! } : {}) })
  const area: PassArea = pass
    ? { kind: "pass", ...homeOf(pass), earlier, ...(current.length > 1 ? { others: current.slice(1).map(homeOf) } : {}) }
    : { kind: "sell", label: "Get a Season Pass", line: "", earlier }

  const phone = client.phone ?? ""
  const pills: PillData[] = [...new Set(current.filter((p) => p.status === "active").map((p) => p.season))].map((season) => ({ status: "active", label: `Season Pass ${season}` }))
  const lastVisit = client.lastVisitAt ? shortDate(client.lastVisitAt, TIME_ZONE) : ""
  const customerQuotes: CustomerQuoteRow[] = quotes.map((q) => ({ id: q.number, service: q.serviceName, amount: dollars(q.total), status: `quote-${q.state}` as PillStatus, statusLabel: statusLabel(`quote-${q.state}` as PillStatus), sortDay: q.createdOn }))

  return {
    id: client.id,
    name,
    firstName: client.firstName,
    contact: { channel: reachChannel(client), phone: { text: phone ? formatPhone(phone) : "", href: telOf(phone) }, email: client.email ?? "" },
    address: [street, town ? `${town}, CO` : ""],
    subtitle: `Customer since ${monthYear(createdAt)}${whereLine(properties, street, town)}`,
    pills,
    status,
    statusFacts,
    ...(client.archivedAt ? { archivedOn: shortDate(client.archivedAt, TIME_ZONE) } : {}),
    ...(deletable && !tech ? { untouched: true } : {}),
    ...(client.doNotService ? { doNotService: client.doNotService } : {}),
    band: {
      next: nextVisit ? { value: shortDay(nextVisit.d), sub: [timeOf(nextVisit.v), nextVisit.v.personName?.split(" ")[0]].filter(Boolean).join(", "), ...(nextVisit.v.jobId ? { jobId: nextVisit.v.jobId } : {}) } : { value: "None", sub: "Nothing scheduled" },
      unpaid: unpaidNow > 0 ? { value: dollars(unpaidNow), sub: open ? `${INVOICE_LIST_WORDS[open.status]}, due ${shortDate(open.dueOn)}` : "Not invoiced yet", alert: pastDue, ...(open ? { invoiceId: open.id } : {}) } : { value: "$0", sub: "Nothing unpaid" },
      pass: pass ? { value: `Season Pass ${pass.season}`, sub: `${current.map((p) => p.number).join(", ")}, ${statusLabel(pass.status).toLowerCase()}`, jobId: pass.id } : { value: "None", sub: "No Season Pass" },
      card: card ? { value: `${card.brand ? card.brand.charAt(0).toUpperCase() + card.brand.slice(1) : "Card"} ${card.last4}`, sub: card.expires ? `Expires ${card.expires.slice(5, 7)}/${card.expires.slice(2, 4)}` : "" } : { value: "No card", sub: "Add one when you collect" },
    },
    ...(unpaidNow > 0 ? { unpaid: dollars(unpaidNow) } : {}),
    ...(collect ? { collect } : {}),
    ...(open ? { openInvoice: { id: open.id, number: open.number, amount: dollars(open.amount), jobName: open.jobName, due: shortDate(open.dueOn) } } : {}),
    lastVisit,
    ...(sellPass ? { sellPass } : {}),
    jobs,
    quotes: customerQuotes,
    billing,
    messages: [...data.messages.filter((m) => m.clientId === client.id), ...repliesOf(client.id, replies)],
    photos: customerPhotosOf(data, client.id),
    notes: (client.timeline ?? []) as TimelineLine[],
    property: propertyFacts(property),
    properties,
    consent: consentOf(client),
    area,
  }
}
