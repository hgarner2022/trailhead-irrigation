import "server-only"
import { and, desc, eq, gt, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import type { VisitReportData } from "@/emails/visit-report"
import { reportPhotoUrl, type ReportSource } from "@/lib/messaging/tokens"
import { reportForInvoice, reportForPayment } from "./report"

// "What we did" for an email, read when the email is SENT (not when it was queued), so a queued receipt or invoice, an old row and the email that stands in for a
// text all carry the report as it is then. Only the invoice email and the receipt email carry it (the prototype); every photo is a link bound to that invoice or
// payment (`reportPhotoUrl`), which opens only while the report still shows the photo. A row with no origin to build the address from carries no photos.

type Row = Pick<typeof s.messageLog.$inferSelect, "organizationId" | "kind" | "key" | "visitId" | "data">

/** The invoice or payment a receipt or invoice email is about, from its key (`invoice-<id>`, `payment-<id>`, `visit-<id>`; an email standing in for a text adds `~email`). */
async function sourceOf(db: Database, row: Row): Promise<ReportSource | null> {
  const key = row.key.replace(/~email$/, "")
  if (row.kind === "invoice") return key.startsWith("invoice-") ? { invoiceId: key.slice("invoice-".length) } : null
  if (row.kind !== "receipt") return null
  if (key.startsWith("payment-")) return { paymentId: key.slice("payment-".length) }
  // a Season Pass visit charged on the card: the newest payment that went through for the visit
  const visitId = key.startsWith("visit-") ? key.slice("visit-".length) : row.visitId
  if (!visitId) return null
  const [pay] = await db
    .select({ id: s.charge.id })
    .from(s.charge)
    .where(and(eq(s.charge.organizationId, row.organizationId), eq(s.charge.visitId, visitId), eq(s.charge.status, "succeeded"), gt(s.charge.amount, 0), isNull(s.charge.refundsPaymentId)))
    .orderBy(desc(s.charge.createdAt))
    .limit(1)
  return pay ? { paymentId: pay.id } : null
}

/** The report a receipt or invoice email carries, or null (any other kind, nothing to show, the invoice sent without it). */
export async function reportForMessage(db: Database, row: Row): Promise<VisitReportData | null> {
  if (row.kind !== "invoice" && row.kind !== "receipt") return null
  const source = await sourceOf(db, row)
  if (!source) return null
  const origin = row.data && typeof row.data.origin === "string" ? row.data.origin : null
  const url = (photoId: string) => reportPhotoUrl(origin ?? "", source, photoId)
  let report: VisitReportData | null
  if ("invoiceId" in source) {
    const [invoice] = await db.select().from(s.invoice).where(and(eq(s.invoice.id, source.invoiceId), eq(s.invoice.organizationId, row.organizationId)))
    report = invoice ? await reportForInvoice(db, invoice, url) : null
  } else report = await reportForPayment(db, row.organizationId, source.paymentId, url)
  if (report && !origin) report = report.items.length ? { ...report, photos: [] } : null
  return report
}
