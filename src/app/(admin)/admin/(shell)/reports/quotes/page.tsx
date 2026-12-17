import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { today } from "@/api/v1/shared"
import { QuotesReport } from "@/app/(admin)/admin/_screens/design/reports/QuotesReport"
import { loadQuotes } from "../load"

export const metadata: Metadata = { title: "Quotes" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/** Quotes: requests by what each became, and quotes sent, approved, declined and waiting by the month each was sent. */
export default async function QuotesReportPage() {
  const principal = await requireAdmin()
  // Reports are admin-only: a tech is sent Home (their own data would be a part of the picture, read as the whole).
  if (!isAdminRole(principal.role)) redirect("/admin")
  const ctx = await ctxFromSession()
  const facts = await loadQuotes(ctx)
  return <QuotesReport quotes={facts.quotes} requests={facts.requests} since={facts.firstDay} today={today(ctx)} />
}
