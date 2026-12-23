import "server-only"
import type { Metadata } from "next"
import { cache } from "react"
import { notFound } from "next/navigation"
import { InvoiceScreen } from "@/app/(admin)/admin/_screens/invoices/InvoiceScreen"
import { invoicePageHeading } from "@/app/(admin)/admin/_screens/invoices/invoices-model"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { recordMetadata } from "@/lib/admin/record-metadata"
import { requireAdmin } from "@/lib/auth/guard"
import { cancelInvoice, chargeInvoiceCard, recordInvoicePayment, remindInvoice, resendInvoice } from "../../invoice-actions"
import { loadInvoicePage } from "../load"

// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

// read once per request, for the tab and for the page
const load = cache(async (id: string) => {
  const principal = await requireAdmin()
  return loadInvoicePage(await ctxFromSession(), id, { tech: principal.role === "tech" })
})

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const invoice = await load((await params).id)
  return recordMetadata(invoice && invoicePageHeading(invoice), "Invoice")
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const invoice = await load((await params).id)
  if (!invoice) notFound()
  return <InvoiceScreen invoice={invoice} actions={{ remind: remindInvoice, record: recordInvoicePayment, chargeCard: chargeInvoiceCard, resend: resendInvoice, cancel: cancelInvoice }} />
}
