import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { today } from "@/api/v1/shared"
import { RevenueReport } from "@/app/(admin)/admin/_screens/design/reports/RevenueReport"
import { loadRevenue } from "../load"

export const metadata: Metadata = { title: "Revenue" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/** Revenue: what came in by month or week, counted the day it is paid, Jobber's history named. */
export default async function RevenueReportPage() {
  const principal = await requireAdmin()
  // Reports are admin-only: a tech is sent Home (their own data would be a part of the picture, read as the whole).
  if (!isAdminRole(principal.role)) redirect("/admin")
  const ctx = await ctxFromSession()
  return <RevenueReport revenue={await loadRevenue(ctx)} today={today(ctx)} />
}
