// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { adminKey, apiDb, ctxFor, customerPerson, ORG, writeKey } from "@/api/test-helpers"
import { invoicesPayView, invoicesSend } from "@/api/v1/invoices/handlers"
import { paymentsRecord } from "@/api/v1/payments/handlers"
import { paymentsReceipt } from "@/api/v1/portal/receipt"
import { visitsCreate } from "@/api/v1/visits/office"
import { sendMessageRow, type SendDeps } from "@/lib/messaging/send"
import { reportPhotoUrl } from "@/lib/messaging/tokens"
import { stubStripe } from "@/lib/stripe/test-stripe"
import { findReportPhoto, reportForInvoice, reportForPayment, visitReportFor } from "./report"
import { reportForMessage } from "./report-message"

// "What we did" end to end on a real (in-memory) database: the reader, the pay page's and the receipt page's data, the report-bound photo link, the office's
// "Include the visit report" box and the receipt and invoice emails.

const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
beforeEach(() => getStripe.mockReturnValue(stubStripe().stripe))

let db: TestDb
let other: string
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("API_KEY_PEPPER", "test-pepper-for-reports")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
  const [o] = await db.select({ id: s.customer.id }).from(s.customer).where(ne(s.customer.id, "c100")).limit(1)
  other = o!.id
})
afterAll(() => db.close())

const as = (p = adminKey) => ctxFor(db, p, "2027-05-07T20:00:00Z")
let n = 0
const nextDay = () => new Date(Date.UTC(2027, 5, 1 + n++)).toISOString().slice(0, 10)

/** A done repair with a checklist (two ticked, one not, a note on a ticked one) and photos of every kind. */
async function doneVisit(customerId = "c100") {
  const v = await callApi(as(writeKey), visitsCreate, { customerId, kind: "repair", scheduledOn: nextDay(), price: 145, confirm: true })
  await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
  await db.insert(s.checklistItem).values([
    { organizationId: ORG, visitId: v.id, label: "Checked every zone", position: 0, done: true },
    { organizationId: ORG, visitId: v.id, label: "Replaced a head", position: 1, done: true, note: "crew only: gate sticks" },
    { organizationId: ORG, visitId: v.id, label: "Tested the backflow", position: 2, done: false },
  ])
  const photo = (name: string, addedBy: string, shownToCustomer: boolean, deletedAt: Date | null = null) =>
    ({ organizationId: ORG, visitId: v.id, jobId: v.jobId!, customerId, blobKey: `photos/${v.id}/${name}`, contentType: "image/jpeg", bytes: 10, addedBy, shownToCustomer, deletedAt })
  const rows = await db
    .insert(s.photo)
    .values([photo("shown.jpg", "ryan@example.com", true), photo("hidden.jpg", "ryan@example.com", false), photo("mine.jpg", "customer", true), photo("gone.jpg", "ryan@example.com", true, new Date())])
    .returning()
  const [shown, hidden, mine, gone] = rows
  return { v, shown: shown!, hidden: hidden!, mine: mine!, gone: gone! }
}

const urlOf = (id: string) => `/p/${id}`
const urls = (photos: { url: string }[] | undefined) => (photos ?? []).map((p) => p.url).sort()

describe("visitReportFor", () => {
  it("is the ticked items only, no note, and only the photos the customer may see", async () => {
    const { v, shown, mine } = await doneVisit()
    const report = await visitReportFor(db, ORG, "c100", [v.id], urlOf)
    expect(report?.items).toEqual([{ label: "Checked every zone", done: true }, { label: "Replaced a head", done: true }])
    expect(urls(report?.photos)).toEqual([urlOf(shown.id), urlOf(mine.id)].sort())
    expect(JSON.stringify(report)).not.toContain("gate sticks")
  })
  it("gives no report for a visit that is not Complete, of another customer, or with nothing ticked and no shown photo", async () => {
    const { v } = await doneVisit()
    expect(await visitReportFor(db, ORG, other, [v.id], urlOf)).toBeNull()
    await db.update(s.visit).set({ status: "scheduled" }).where(eq(s.visit.id, v.id))
    expect(await visitReportFor(db, ORG, "c100", [v.id], urlOf)).toBeNull()
    const bare = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: nextDay(), price: 145, confirm: true })
    await db.update(s.visit).set({ status: "completed" }).where(eq(s.visit.id, bare.id))
    await db.insert(s.checklistItem).values({ organizationId: ORG, visitId: bare.id, label: "Open item", position: 0, done: false })
    expect(await visitReportFor(db, ORG, "c100", [bare.id], urlOf)).toBeNull()
    expect(await visitReportFor(db, "org_elsewhere", "c100", [bare.id], urlOf)).toBeNull()
  })
})

describe("the invoice: pay page, the include box and its photo links", () => {
  it("carries the report on the pay page with links bound to the invoice, and each link opens only its own report's photos", async () => {
    const { v, shown, hidden, mine, gone } = await doneVisit()
    const bill = await callApi(as(writeKey), invoicesSend, { jobId: v.jobId! })
    const visitor = ctxFor(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], invoiceId: bill.id }, "2027-05-07T20:00:00Z")
    const view = await callApi(visitor, invoicesPayView, { id: bill.id })
    expect(view.report?.items.map((i) => i.label)).toEqual(["Checked every zone", "Replaced a head"])
    expect(urls(view.report?.photos)).toEqual([reportPhotoUrl("", { invoiceId: bill.id }, shown.id), reportPhotoUrl("", { invoiceId: bill.id }, mine.id)].sort())
    const k = (url: string) => new URL(url, "https://site.test").searchParams.get("k")
    const shownK = k(reportPhotoUrl("", { invoiceId: bill.id }, shown.id))
    expect((await findReportPhoto(db, shown.id, { invoiceId: bill.id }, shownK))?.id).toBe(shown.id)
    // a guessed id, another photo's signature, a hidden or removed photo, another invoice: all nothing
    expect(await findReportPhoto(db, "photo_guess", { invoiceId: bill.id }, shownK)).toBeNull()
    expect(await findReportPhoto(db, mine.id, { invoiceId: bill.id }, shownK)).toBeNull()
    expect(await findReportPhoto(db, shown.id, { invoiceId: bill.id }, null)).toBeNull()
    expect(await findReportPhoto(db, hidden.id, { invoiceId: bill.id }, k(reportPhotoUrl("", { invoiceId: bill.id }, hidden.id)))).toBeNull()
    expect(await findReportPhoto(db, gone.id, { invoiceId: bill.id }, k(reportPhotoUrl("", { invoiceId: bill.id }, gone.id)))).toBeNull()
    const elsewhere = await doneVisit()
    expect(await findReportPhoto(db, elsewhere.shown.id, { invoiceId: bill.id }, k(reportPhotoUrl("", { invoiceId: bill.id }, elsewhere.shown.id)))).toBeNull()
    // a photo hidden again after the link went out stops opening
    await db.update(s.photo).set({ shownToCustomer: false }).where(eq(s.photo.id, shown.id))
    expect(await findReportPhoto(db, shown.id, { invoiceId: bill.id }, shownK)).toBeNull()
  })

  it("leaves the report out of the pay page, its photo links and the receipt when the box was unticked", async () => {
    const { v, shown } = await doneVisit()
    const bill = await callApi(as(writeKey), invoicesSend, { jobId: v.jobId!, includeReport: false })
    expect((await callApi(as(), invoicesPayView, { id: bill.id })).report).toBeUndefined()
    const k = new URL(reportPhotoUrl("https://site.test", { invoiceId: bill.id }, shown.id)).searchParams.get("k")
    expect(await findReportPhoto(db, shown.id, { invoiceId: bill.id }, k)).toBeNull()
    const [row] = await db.select().from(s.invoice).where(eq(s.invoice.id, bill.id))
    expect(await reportForInvoice(db, row!, urlOf)).toBeNull()
    const [pay] = await db.insert(s.charge).values({ organizationId: ORG, jobId: v.jobId!, customerId: "c100", attempt: 1, amount: 145, method: "card_now", status: "succeeded", paidOn: "2027-05-07" }).returning()
    await db.update(s.invoice).set({ paidOn: "2027-05-07", paymentId: pay!.id }).where(eq(s.invoice.id, bill.id))
    expect(await reportForPayment(db, ORG, pay!.id, urlOf)).toBeNull()
    expect((await callApi(ctxFor(db, customerPerson("c100")), paymentsReceipt, { id: pay!.id })).report).toBeUndefined()
  })

  it("carries no report once the invoice is voided", async () => {
    const { v } = await doneVisit()
    const bill = await callApi(as(writeKey), invoicesSend, { jobId: v.jobId! })
    await db.update(s.invoice).set({ cancelledAt: new Date() }).where(eq(s.invoice.id, bill.id))
    expect((await callApi(as(), invoicesPayView, { id: bill.id })).report).toBeUndefined()
  })
})

describe("the receipt page", () => {
  it("carries the visit's report for its own customer, photos at the ordinary serving route", async () => {
    const { v, shown, mine } = await doneVisit()
    const pay = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId!, visitId: v.id, amount: 145, method: "check", reference: "1043" })
    const receipt = await callApi(ctxFor(db, customerPerson("c100")), paymentsReceipt, { id: pay.id })
    expect(receipt.report?.items.map((i) => i.label)).toEqual(["Checked every zone", "Replaced a head"])
    expect(urls(receipt.report?.photos)).toEqual([`/api/photos/${shown.id}`, `/api/photos/${mine.id}`].sort())
  })
  it("has no report for a payment on the job as a whole with no invoice", async () => {
    const { v } = await doneVisit()
    const pay = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId!, amount: 145, method: "cash" })
    expect((await callApi(ctxFor(db, customerPerson("c100")), paymentsReceipt, { id: pay.id })).report).toBeUndefined()
  })
})

describe("the receipt and invoice emails", () => {
  const deps = () => ({ email: vi.fn(async () => ({ id: "re_1" })), sms: vi.fn(async () => ({ id: "SM1" })), smsConfigured: () => true }) as unknown as SendDeps & { email: ReturnType<typeof vi.fn> }
  const sendNow = async (row: typeof s.messageLog.$inferSelect) => {
    const d = deps()
    await db.update(s.messageLog).set({ channel: "email", to: "dana@example.com", status: "queued" }).where(eq(s.messageLog.id, row.id))
    expect(await sendMessageRow(db, row.id, { deps: d })).toBe("sent")
    return d.email.mock.calls[0]![0] as { html: string; text: string }
  }

  it("the invoice email renders the ticked items and embeds the photos at links bound to the invoice; the box off leaves it all out", async () => {
    const { v, shown, hidden } = await doneVisit()
    const bill = await callApi(as(writeKey), invoicesSend, { jobId: v.jobId! })
    const [msg] = await db.select().from(s.messageLog).where(eq(s.messageLog.key, `invoice-${bill.id}`))
    const sent = await sendNow(msg!)
    expect(sent.html).toContain("What we did")
    expect(sent.html).toContain("Checked every zone")
    expect(sent.html).not.toContain("Tested the backflow")
    expect(sent.html).not.toContain("gate sticks")
    expect(sent.html).toContain(reportPhotoUrl("https://site.test", { invoiceId: bill.id }, shown.id).replace(/&/g, "&amp;"))
    expect(sent.html).not.toContain(hidden.id)
    expect(sent.text).toContain("[x] Checked every zone")
    expect(sent.text).toContain("2 photos are on your invoice page.")

    const off = await doneVisit()
    const quiet = await callApi(as(writeKey), invoicesSend, { jobId: off.v.jobId!, includeReport: false })
    const [quietMsg] = await db.select().from(s.messageLog).where(eq(s.messageLog.key, `invoice-${quiet.id}`))
    const quietSent = await sendNow(quietMsg!)
    expect(quietSent.html).not.toContain("What we did")
    expect(quietSent.text).not.toContain("What we did")
  })

  it("the receipt email carries the report with links bound to the payment, and a payment with no visit carries none", async () => {
    const { v, shown } = await doneVisit()
    const pay = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId!, visitId: v.id, amount: 145, method: "venmo" })
    const [msg] = await db.select().from(s.messageLog).where(eq(s.messageLog.key, `payment-${pay.id}`))
    const sent = await sendNow(msg!)
    expect(sent.html).toContain("What we did")
    expect(sent.html).toContain(reportPhotoUrl("https://site.test", { paymentId: pay.id }, shown.id).replace(/&/g, "&amp;"))
    expect(sent.text).toContain("2 photos are on your receipt page.")
    const k = new URL(reportPhotoUrl("https://site.test", { paymentId: pay.id }, shown.id)).searchParams.get("k")
    expect((await findReportPhoto(db, shown.id, { paymentId: pay.id }, k))?.id).toBe(shown.id)
    // the payment's signature never opens the photo as the invoice's, and the reverse
    expect(await findReportPhoto(db, shown.id, { invoiceId: pay.id }, k)).toBeNull()

    const whole = await doneVisit()
    const jobPay = await callApi(as(writeKey), paymentsRecord, { jobId: whole.v.jobId!, amount: 145, method: "cash" })
    const [jobMsg] = await db.select().from(s.messageLog).where(eq(s.messageLog.key, `payment-${jobPay.id}`))
    expect(await reportForMessage(db, jobMsg!)).toBeNull()
    expect(await reportForMessage(db, { ...jobMsg!, kind: "invoice-reminder" })).toBeNull()
  })
})
