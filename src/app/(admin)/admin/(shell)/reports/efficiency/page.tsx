import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { today } from "@/api/v1/shared"
import { EfficiencyReport } from "@/app/(admin)/admin/_screens/design/reports/EfficiencyReport"
import { loadEfficiency } from "../load"

export const metadata: Metadata = { title: "Efficiency" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/** Efficiency: how full the days are and how much of them is driving, by week, from the app's own visits before today. */
export default async function EfficiencyReportPage() {
  const principal = await requireAdmin()
  // Reports are admin-only: a tech is sent Home (their own data would be a part of the picture, read as the whole).
  if (!isAdminRole(principal.role)) redirect("/admin")
  const ctx = await ctxFromSession()
  const facts = await loadEfficiency(ctx)
  return <EfficiencyReport days={facts.days} bookings={facts.bookings} since={facts.firstDay} today={today(ctx)} />
}
