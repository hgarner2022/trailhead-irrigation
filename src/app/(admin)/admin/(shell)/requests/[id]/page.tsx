import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ApiError } from "@/api/core/errors"
import { RequestScreen } from "@/app/(admin)/admin/_screens/RequestScreen"
import { RecordNotFound } from "@/app/(admin)/admin/_screens/design/RecordStates"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { loadRequestPage } from "@/lib/admin/requests-quotes-data"
import { requireAdmin } from "@/lib/auth/guard"

export const metadata: Metadata = { title: "Request" }
export const dynamic = "force-dynamic"

/** One request, on a page of its own. A request that is not the organization's reads as one that is not there. */
export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const principal = await requireAdmin()
  if (principal.role === "tech") redirect("/admin")
  const { id } = await params
  const data = await loadRequestPage(await ctxFromSession(), id).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  })
  if (!data) return <RecordNotFound section="requests" />
  return <RequestScreen key={data.request.id} request={data.request} known={data.known} timeline={data.timeline} now={new Date().toISOString()} jobChoices={data.jobChoices} initialPick={data.initialPick} />
}
