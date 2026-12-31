import "server-only"
import type { Metadata } from "next"
import { CustomersScreen } from "@/app/(admin)/admin/_screens/CustomersScreen"
import { getAdminData } from "@/lib/admin/data"
import { requireAdmin } from "@/lib/auth/guard"
import { visitActions } from "../visit-action-set"
import { jobActions } from "../job-action-set"
import { archiveCustomers, deleteCustomers } from "../bulk-actions"
import { openWorkByCustomer } from "@/api/v1/customers/standing"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { deletableCustomerIds } from "@/lib/customers/deletable"

export const metadata: Metadata = { title: "Customers" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ customer?: string; job?: string; visit?: string }> }) {
  const principal = await requireAdmin()
  const { customer, job, visit } = await searchParams
  const data = await getAdminData("live")
  // bulk archive and delete are the office's; the lists of who may go are read by the same rules the handlers refuse by
  const bulk = principal.role === "tech" ? undefined : await bulkOf()
  return <CustomersScreen data={data} today={new Date().toISOString()} defaultSelectedId={customer} defaultJobId={job} defaultVisitId={visit} tech={principal.role === "tech"} visitActions={visitActions} jobActions={jobActions} bulk={bulk} />
}

async function bulkOf() {
  const ctx = await ctxFromSession()
  const [open, deletable] = await Promise.all([openWorkByCustomer(ctx), deletableCustomerIds(ctx.db, ctx.organizationId)])
  return { openWork: [...open.keys()], deletable, archive: archiveCustomers, delete: deleteCustomers }
}
