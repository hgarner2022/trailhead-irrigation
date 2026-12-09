import "server-only"
import type { Metadata } from "next"
import { JobScreen } from "@/app/(admin)/admin/_screens/JobScreen"
import { RecordNotFound } from "@/app/(admin)/admin/_screens/design/RecordStates"
import { jobFacts } from "@/app/(admin)/admin/_screens/job-panel-model"
import { getAdminData } from "@/lib/admin/data"
import { requireAdmin } from "@/lib/auth/guard"
import { recordMarketingOptOut } from "../../actions"
import { jobActions } from "../../job-action-set"
import { visitActions } from "../../visit-action-set"

export const metadata: Metadata = { title: "Job" }
// Always the live numbers, read fresh for the signed-in person.
export const dynamic = "force-dynamic"

/** One job on a page of its own. A job that is not the organization's (or, for a tech, not on one of their visits) reads as one that is not there; `?visit=` opens one of its visits in place. */
export default async function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ visit?: string }> }) {
  await requireAdmin()
  const { id } = await params
  const { visit } = await searchParams
  const data = await getAdminData("live")
  const today = new Date().toISOString()
  if (!jobFacts(data, id, today)) return <RecordNotFound section="jobs" />
  return <JobScreen data={data} today={today} jobId={id} defaultVisitId={visit} actions={jobActions} visitActions={visitActions} customerActions={{ recordMarketingOptOut }} />
}
