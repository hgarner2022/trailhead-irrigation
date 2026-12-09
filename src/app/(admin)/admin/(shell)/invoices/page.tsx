import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { callApi } from "@/api/core/call"
import { customersGet } from "@/api/v1/customers/handlers"
import { InvoicesScreen } from "@/app/(admin)/admin/_screens/invoices/InvoicesScreen"
import type { InvoiceContact } from "@/app/(admin)/admin/_screens/invoices/invoice-actions-types"
import { isOut } from "@/app/(admin)/admin/_screens/invoices/invoices-model"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { formatPhone } from "@/lib/format/contact"
import { requireAdmin } from "@/lib/auth/guard"
import { INVOICE_STATUSES } from "@/app/(admin)/admin/_screens/invoices/invoices-model"
import { cancelInvoice, recordInvoicePayment, remindInvoice } from "../invoice-actions"
import { loadInvoiceList } from "./load"

export const metadata: Metadata = { title: "Invoices" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

const MOST_CONTACTS = 40

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ invoice?: string; status?: string }> }) {
  const principal = await requireAdmin()
  const { invoice, status } = await searchParams
  // An older address, `?invoice=<id>` (a chip in a job, a customer or a message), opens the invoice's own page.
  if (invoice) redirect(`/admin/invoices/${encodeURIComponent(invoice)}`)
  const ctx = await ctxFromSession()
  const { rows, totals } = await loadInvoiceList(ctx)
  // How to reach each customer who owes, for the words of a confirmation (the first name and their number or address).
  const owing = [...new Set(rows.filter((r) => isOut(r.status)).map((r) => r.customerId))].slice(0, MOST_CONTACTS)
  const contacts: Record<string, InvoiceContact> = {}
  await Promise.all(
    owing.map(async (id) => {
      const c = await callApi(ctx, customersGet, { id }).catch(() => null)
      if (c) contacts[id] = { first: c.firstName, channel: c.phone ? "text" : "email", phone: c.phone ? formatPhone(c.phone) : "", email: c.email ?? "" }
    }),
  )
  const month = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "America/Denver" }).format(new Date())
  const wanted = status?.split(",").filter((s) => (INVOICE_STATUSES as readonly string[]).includes(s))
  return (
    <InvoicesScreen
      rows={rows}
      totals={totals}
      monthName={month}
      contacts={contacts}
      canRemind={principal.role !== "tech"}
      initialFilters={wanted?.length ? [{ column: "status", values: wanted }] : []}
      actions={{ remind: remindInvoice, record: recordInvoicePayment, cancel: cancelInvoice }}
    />
  )
}
