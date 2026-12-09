import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { RequestsScreen } from "@/app/(admin)/admin/_screens/RequestsScreen"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { loadRequestsList } from "@/lib/admin/requests-quotes-data"
import { requireAdmin } from "@/lib/auth/guard"

export const metadata: Metadata = { title: "Requests" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

const STATUSES = ["new", "seen", "archived"]

/** The Requests list. A tech has no Requests (docs/ROLES.md), so they are sent Home. An old link, `?request=<id>`, opens that request's page. */
export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ request?: string; status?: string }> }) {
  const principal = await requireAdmin()
  if (principal.role === "tech") redirect("/admin")
  const { request, status } = await searchParams
  if (request) redirect(`/admin/requests/${encodeURIComponent(request)}`)
  const { requests, known } = await loadRequestsList(await ctxFromSession())
  return <RequestsScreen requests={requests} known={known} now={new Date().toISOString()} defaultStatus={STATUSES.includes(status ?? "") ? status : undefined} />
}
