import "server-only"
import type { Metadata } from "next"
import { cache } from "react"
import { JobScreen } from "@/app/(admin)/admin/_screens/JobScreen"
import { RecordNotFound } from "@/app/(admin)/admin/_screens/design/RecordStates"
import { pageHeading } from "@/app/(admin)/admin/_screens/job-page-model"
import { jobFacts } from "@/app/(admin)/admin/_screens/job-panel-model"
import { getAdminData } from "@/lib/admin/data"
import { recordMetadata } from "@/lib/admin/record-metadata"
import { requireAdmin } from "@/lib/auth/guard"
import { jobActions } from "../../job-action-set"
import { visitActions } from "../../visit-action-set"

// Always the live numbers, read fresh for the signed-in person.
export const dynamic = "force-dynamic"

// read once per request, for the tab and for the page
const load = cache(async (id: string) => {
  const principal = await requireAdmin()
  const data = await getAdminData("live")
  const today = new Date().toISOString()
  return { principal, data, today, facts: jobFacts(data, id, today) }
})

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { facts } = await load((await params).id)
  return recordMetadata(facts && pageHeading(facts), "Job")
}

/** One job on a page of its own. A job that is not the organization's (or, for a tech, not on one of their visits) reads as one that is not there; `?visit=` opens one of its visits in place. */
export default async function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ visit?: string }> }) {
  const { id } = await params
  const { visit } = await searchParams
  const { principal, data, today, facts } = await load(id)
  if (!facts) return <RecordNotFound section="jobs" />
  return <JobScreen data={data} today={today} jobId={id} tech={principal.role === "tech"} defaultVisitId={visit} actions={jobActions} visitActions={visitActions} />
}
