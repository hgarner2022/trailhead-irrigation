import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { AgedReceivablesReport } from "@/app/(admin)/admin/_screens/design/reports/AgedReceivablesReport"
import { cancelInvoice, recordInvoicePayment, remindInvoice } from "../../invoice-actions"
import { loadContacts, loadUnpaid } from "../load"

export const metadata: Metadata = { title: "Aged receivables" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/** Aged receivables: everything unpaid as of today, by how late it is. Remind and Collect payment are the Invoices list's own actions. */
export default async function AgedReceivablesPage() {
  const principal = await requireAdmin()
  // Reports are admin-only: a tech is sent Home (their own data would be a part of the picture, read as the whole).
  if (!isAdminRole(principal.role)) redirect("/admin")
  const ctx = await ctxFromSession()
  const { unpaid, today } = await loadUnpaid(ctx)
  const contacts = await loadContacts(ctx, unpaid)
  return <AgedReceivablesReport unpaid={unpaid} today={today} live={{ actions: { remind: remindInvoice, record: recordInvoicePayment, cancel: cancelInvoice }, contacts }} />
}
