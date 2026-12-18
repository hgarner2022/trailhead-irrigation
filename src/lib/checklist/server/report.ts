import "server-only"
import { and, desc, eq, inArray, isNull } from "drizzle-orm"
import type { Database } from "@/db/types"
import * as s from "@/db/schema"
import type { VisitReportData } from "@/emails/visit-report"
import { verifyReportPhoto, type ReportSource } from "@/lib/messaging/tokens"
import { reportIncluded, shapeVisitReport } from "../report"

// The one reader of "What we did" (the shaping and the rules are `../report.ts`): a visit's done checklist items and the photos its customer may read. Read by the
// receipt page (`payments.receipt`), the pay page (`invoices.payView`), the receipt and invoice emails (at send time, `src/lib/messaging/send.ts`) and the serving
// route for a report-bound photo link (`findReportPhoto`), so a photo is linked from a report exactly when the report shows it. Everything is scoped by organization.

type InvoiceRow = typeof s.invoice.$inferSelect

/** The report of some visits of one customer, or null when nothing is done and no photo is shown. */
export async function visitReportFor(db: Database, organizationId: string, customerId: string, visitIds: string[], photoUrl: (photoId: string) => string): Promise<VisitReportData | null> {
  const ids = [...new Set(visitIds)]
  if (ids.length === 0) return null
  const [visits, items, photos] = await Promise.all([
    db.select({ id: s.visit.id, customerId: s.visit.customerId, status: s.visit.status }).from(s.visit).where(and(eq(s.visit.organizationId, organizationId), inArray(s.visit.id, ids))),
    db.select({ visitId: s.checklistItem.visitId, label: s.checklistItem.label, position: s.checklistItem.position, done: s.checklistItem.done }).from(s.checklistItem).where(and(eq(s.checklistItem.organizationId, organizationId), inArray(s.checklistItem.visitId, ids))),
    db
      .select({ id: s.photo.id, visitId: s.photo.visitId, addedBy: s.photo.addedBy, shownToCustomer: s.photo.shownToCustomer, deletedAt: s.photo.deletedAt })
      .from(s.photo)
      .where(and(eq(s.photo.organizationId, organizationId), inArray(s.photo.visitId, ids), isNull(s.photo.deletedAt)))
      .orderBy(s.photo.createdAt, s.photo.id),
  ])
  // in the order the caller named the visits
  const ordered = ids.map((id) => visits.find((v) => v.id === id)).filter((v): v is (typeof visits)[number] => Boolean(v))
  return shapeVisitReport(customerId, ordered, items, photos, photoUrl)
}

/** Whether the invoice was sent with the report: the office's "Include the visit report" box, kept on the `invoice.sent` event (on when it says nothing). */
export async function invoiceIncludesReport(db: Database, invoice: Pick<InvoiceRow, "id" | "organizationId">): Promise<boolean> {
  const [sent] = await db
    .select({ detail: s.event.detail })
    .from(s.event)
    .where(and(eq(s.event.organizationId, invoice.organizationId), eq(s.event.about, "invoice"), eq(s.event.aboutId, invoice.id), eq(s.event.kind, "invoice.sent")))
    .orderBy(desc(s.event.at))
    .limit(1)
  return reportIncluded(sent?.detail)
}

/** The report an invoice carries: the visits its frozen lines name, unless the office left the report out or the invoice was voided. */
export async function reportForInvoice(db: Database, invoice: InvoiceRow, photoUrl: (photoId: string) => string): Promise<VisitReportData | null> {
  if (invoice.cancelledAt) return null
  const visitIds = invoice.lines.map((l) => l.visitId).filter((v): v is string => Boolean(v))
  if (visitIds.length === 0 || !(await invoiceIncludesReport(db, invoice))) return null
  return visitReportFor(db, invoice.organizationId, invoice.customerId, visitIds, photoUrl)
}

/**
 * The report a receipt carries: a payment that settled an invoice carries that invoice's (so an invoice sent without it gives a receipt without it), a
 * payment for one visit carries that visit's, and a payment on the job as a whole with no invoice (a deposit) carries none. A refund or a failed payment has none.
 */
export async function reportForPayment(db: Database, organizationId: string, paymentId: string, photoUrl: (photoId: string) => string): Promise<VisitReportData | null> {
  const [pay] = await db.select().from(s.charge).where(and(eq(s.charge.id, paymentId), eq(s.charge.organizationId, organizationId)))
  if (!pay || pay.status !== "succeeded" || pay.amount <= 0 || pay.refundsPaymentId || !pay.customerId) return null
  const [settled] = await db.select().from(s.invoice).where(and(eq(s.invoice.organizationId, organizationId), eq(s.invoice.paymentId, pay.id)))
  if (settled) return reportForInvoice(db, settled, photoUrl)
  if (!pay.visitId) return null
  return visitReportFor(db, organizationId, pay.customerId, [pay.visitId], photoUrl)
}

/**
 * A photo opened by a report-bound link (`reportPhotoUrl`: the pay page, the invoice and receipt emails), or null, which the route answers with its one plain 404.
 * The signature must be over this source and this photo, and the source's report, read again now by the same reader, must still show the photo: a photo hidden
 * again, removed, of another visit or another customer, an invoice voided or sent without the report, and a guessed id all answer null.
 */
export async function findReportPhoto(db: Database, photoId: string, source: ReportSource, token: string | null): Promise<typeof s.photo.$inferSelect | null> {
  if (!verifyReportPhoto(source, photoId, token)) return null
  const [photo] = await db.select().from(s.photo).where(and(eq(s.photo.id, photoId), isNull(s.photo.deletedAt)))
  if (!photo) return null
  const org = photo.organizationId
  const byId = (id: string) => id
  let report: VisitReportData | null = null
  if ("invoiceId" in source) {
    const [invoice] = await db.select().from(s.invoice).where(and(eq(s.invoice.id, source.invoiceId), eq(s.invoice.organizationId, org)))
    report = invoice ? await reportForInvoice(db, invoice, byId) : null
  } else report = await reportForPayment(db, org, source.paymentId, byId)
  return report?.photos.some((p) => p.url === photo.id) ? photo : null
}
