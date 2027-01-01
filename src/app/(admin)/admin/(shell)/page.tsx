import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { jobUrl } from "@/lib/admin/links"
import { HomeScreen } from "@/app/(admin)/admin/_screens/HomeScreen"
import { getAdminData } from "@/lib/admin/data"
import { requireAdmin } from "@/lib/auth/guard"
import { isTechPrincipal } from "@/lib/auth/visible-visits"
import { visitActions } from "./visit-action-set"
import { jobActions } from "./job-action-set"
import { attentionAction, dismissAttention } from "./actions"
import { answerTimeOff } from "./time-off-actions"

export const metadata: Metadata = { title: "Home" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

export default async function HomePage({ searchParams }: { searchParams: Promise<{ customer?: string; job?: string; visit?: string }> }) {
  const principal = await requireAdmin()
  const { customer, job, visit } = await searchParams
  // an old `?job=<id>` address is the job's own page now
  if (job) redirect(jobUrl(job))
  const data = await getAdminData("live")
  return <HomeScreen needs={{}} tech={isTechPrincipal(principal)} data={data} today={new Date().toISOString()} onAttentionAction={attentionAction} onDismiss={dismissAttention} onAnswerTimeOff={answerTimeOff} visitActions={visitActions} jobActions={jobActions} defaultCustomerId={customer} defaultJobId={job} defaultVisitId={visit} />
}
