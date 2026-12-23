import "server-only"
import type { Metadata } from "next"
import { cache } from "react"
import { redirect } from "next/navigation"
import { ApiError } from "@/api/core/errors"
import { RequestScreen } from "@/app/(admin)/admin/_screens/RequestScreen"
import { RecordNotFound } from "@/app/(admin)/admin/_screens/design/RecordStates"
import { requestPageHeading } from "@/app/(admin)/admin/_screens/design/requests/request-model"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { loadRequestPage } from "@/lib/admin/requests-quotes-data"
import { recordMetadata } from "@/lib/admin/record-metadata"
import { requireAdmin } from "@/lib/auth/guard"

export const dynamic = "force-dynamic"

// read once per request, for the tab and for the page; null for a request that is not there
const load = cache(async (id: string) => {
  const principal = await requireAdmin()
  if (principal.role === "tech") redirect("/admin")
  try {
    return await loadRequestPage(await ctxFromSession(), id)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
})

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const data = await load((await params).id)
  return recordMetadata(data && requestPageHeading(data.request), "Request")
}

/** One request, on a page of its own. A request that is not the organization's reads as one that is not there. */
export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const data = await load((await params).id)
  if (!data) return <RecordNotFound section="requests" />
  return <RequestScreen key={data.request.id} request={data.request} known={data.known} timeline={data.timeline} now={new Date().toISOString()} jobChoices={data.jobChoices} initialPick={data.initialPick} />
}
