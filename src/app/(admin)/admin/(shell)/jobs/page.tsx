import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { jobUrl } from "@/lib/admin/links"
import { JobsScreen } from "@/app/(admin)/admin/_screens/JobsScreen"
import { MONEY_OPTIONS, STAGE_OPTIONS, filterFrom, jobRows, serviceOptions } from "@/app/(admin)/admin/_screens/jobs-model"
import { getAdminData } from "@/lib/admin/data"
import { requireAdmin } from "@/lib/auth/guard"
import { jobActions } from "../job-action-set"
import { visitActions } from "../visit-action-set"
import { recordMarketingOptOut } from "../actions"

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
  const services = serviceOptions(data.services, jobRows(data, today))
  const defaultFilters = [...filterFrom("money", money, MONEY_OPTIONS), ...filterFrom("stage", status, STAGE_OPTIONS), ...filterFrom("kind", kind, services)]
  return <JobsScreen data={data} today={today} defaultVisitId={visit} defaultFilters={defaultFilters} actions={jobActions} visitActions={visitActions} customerActions={{ recordMarketingOptOut }} />
}
