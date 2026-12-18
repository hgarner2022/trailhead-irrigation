import "server-only"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { InvoiceScreen } from "@/app/(admin)/admin/_screens/invoices/InvoiceScreen"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { cancelInvoice, chargeInvoiceCard, recordInvoicePayment, remindInvoice, resendInvoice } from "../../invoice-actions"
import { loadInvoicePage } from "../load"

export const metadata: Metadata = { title: "Invoice" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const principal = await requireAdmin()
  const { id } = await params
  const invoice = await loadInvoicePage(await ctxFromSession(), id, { tech: principal.role === "tech" })
  if (!invoice) notFound()
  return <InvoiceScreen invoice={invoice} actions={{ remind: remindInvoice, record: recordInvoicePayment, chargeCard: chargeInvoiceCard, resend: resendInvoice, cancel: cancelInvoice }} />
}
