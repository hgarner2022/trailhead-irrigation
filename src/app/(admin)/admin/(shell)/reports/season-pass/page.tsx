import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { today } from "@/api/v1/shared"
import { SeasonPassReport } from "@/app/(admin)/admin/_screens/design/reports/SeasonPassReport"
import { loadPasses } from "../load"

export const metadata: Metadata = { title: "Season Pass" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/** Season Pass: this season against last, what became of last season's passes, and every pass with a link to its job. */
export default async function SeasonPassReportPage() {
  const principal = await requireAdmin()
  // Reports are admin-only: a tech is sent Home (their own data would be a part of the picture, read as the whole).
  if (!isAdminRole(principal.role)) redirect("/admin")
  const ctx = await ctxFromSession()
  const facts = await loadPasses(ctx)
  return <SeasonPassReport passes={facts.passes} season={facts.season} today={today(ctx)} />
}
