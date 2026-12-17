import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { today } from "@/api/v1/shared"
import { ProductsServicesReport } from "@/app/(admin)/admin/_screens/design/reports/ProductsServicesReport"
import { loadWork } from "../load"

export const metadata: Metadata = { title: "Products and services" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/** Products and services: revenue, visits and the average per visit by service or by town, counted on complete visits on the day each was complete. */
export default async function ProductsServicesReportPage() {
  const principal = await requireAdmin()
  // Reports are admin-only: a tech is sent Home (their own data would be a part of the picture, read as the whole).
  if (!isAdminRole(principal.role)) redirect("/admin")
  const ctx = await ctxFromSession()
  const work = await loadWork(ctx)
  return <ProductsServicesReport visits={work.visits} since={work.firstDay} today={today(ctx)} />
}
