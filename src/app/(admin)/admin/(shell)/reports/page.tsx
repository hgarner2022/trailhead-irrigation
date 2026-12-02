import "server-only"
import type { Metadata } from "next"
import { ReportsScreen } from "@/app/(admin)/admin/_screens/ReportsScreen"
import { getAdminData } from "@/lib/admin/data"
import { redirect } from "next/navigation"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"

export const metadata: Metadata = { title: "Reports" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

export default async function ReportsPage() {
  const principal = await requireAdmin()
  // Reports and revenue are admin-only: a tech is sent Home (their own data would be a part of the picture, read as the whole).
  if (!isAdminRole(principal.role)) redirect("/admin")
  const data = await getAdminData("live")
  return <ReportsScreen data={data} today={new Date().toISOString()} />
}
