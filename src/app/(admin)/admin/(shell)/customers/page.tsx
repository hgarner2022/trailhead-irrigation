import "server-only"
import type { Metadata } from "next"
import { CustomersScreen } from "@/app/(admin)/admin/_screens/CustomersScreen"
import { getAdminData } from "@/lib/admin/data"
import { requireAdmin } from "@/lib/auth/guard"
import { visitActions } from "../visit-action-set"
import { jobActions } from "../job-action-set"

export const metadata: Metadata = { title: "Customers" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ customer?: string; job?: string; visit?: string }> }) {
  const principal = await requireAdmin()
  const { customer, job, visit } = await searchParams
  const data = await getAdminData("live")
  return <CustomersScreen data={data} today={new Date().toISOString()} defaultSelectedId={customer} defaultJobId={job} defaultVisitId={visit} tech={principal.role === "tech"} visitActions={visitActions} jobActions={jobActions} />
}
