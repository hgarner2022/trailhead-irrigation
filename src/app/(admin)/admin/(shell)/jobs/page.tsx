import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { jobUrl } from "@/lib/admin/links"
import { JobsScreen } from "@/app/(admin)/admin/_screens/JobsScreen"
import { BILLING_OPTIONS, gridJobOf, statusOptionsOf } from "@/app/(admin)/admin/_screens/jobs-grid-model"
import { filterFrom, jobRows, serviceOptions } from "@/app/(admin)/admin/_screens/jobs-model"
import { getAdminData } from "@/lib/admin/data"
import { requireAdmin } from "@/lib/auth/guard"
import { jobActions } from "../job-action-set"
import { visitActions } from "../visit-action-set"

export const metadata: Metadata = { title: "Jobs" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ job?: string; visit?: string; money?: string; status?: string; kind?: string }> }) {
  await requireAdmin()
  const { job, visit, money, status, kind } = await searchParams
  // an old `?job=<id>` address is the job's own page now
  if (job) redirect(visit ? `${jobUrl(job)}?visit=${encodeURIComponent(visit)}` : jobUrl(job))
  const data = await getAdminData("live")
  const today = new Date().toISOString()
  const rows = jobRows(data, today)
  // `?money=` is the Billing filter, `?status=` the Status filter and `?kind=` the Job filter, as the addresses that already exist spell them
  const defaultFilters = [...filterFrom("billing", money, BILLING_OPTIONS), ...filterFrom("stage", status, statusOptionsOf(rows.map(gridJobOf))), ...filterFrom("service", kind, serviceOptions(data.services, rows))]
  return <JobsScreen data={data} today={today} defaultVisitId={visit} defaultFilters={defaultFilters} actions={jobActions} visitActions={visitActions} />
}
