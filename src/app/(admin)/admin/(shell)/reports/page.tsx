import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { ReportsHome } from "@/app/(admin)/admin/_screens/design/reports/ReportsHome"
import { LIVE_REPORTS } from "@/app/(admin)/admin/_screens/design/reports/report-list"
import { passGlanceOf } from "@/app/(admin)/admin/_screens/reports/reports-live"
import { loadPasses, loadRevenue, loadUnpaid } from "./load"

export const metadata: Metadata = { title: "Reports" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/** The Reports home: revenue by month, the figures worth a glance (the Season Passes of this season among them), and the five reports. */
export default async function ReportsPage() {
  const principal = await requireAdmin()
  // Reports are admin-only: a tech is sent Home (their own data would be a part of the picture, read as the whole).
  if (!isAdminRole(principal.role)) redirect("/admin")
  const ctx = await ctxFromSession()
  const [revenue, { unpaid, today }, passes] = await Promise.all([loadRevenue(ctx), loadUnpaid(ctx), loadPasses(ctx)])
  return <ReportsHome revenue={revenue} unpaid={unpaid} today={today} passes={passGlanceOf(passes)} reports={LIVE_REPORTS} />
}
