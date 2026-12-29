import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { callApi } from "@/api/core/call"
import { peopleMe } from "@/api/v1/people/handlers"
import { scheduleTimeOffRequests } from "@/api/v1/schedule/time-off"
import { ProfileLive } from "@/app/(admin)/admin/_screens/ProfileLive"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { timeOffRequestOf } from "@/lib/admin/time-off-request-of"
import { requireAdmin } from "@/lib/auth/guard"

export const metadata: Metadata = { title: "Profile" }
export const dynamic = "force-dynamic"

/** The signed-in person's own page, an admin's and a tech's alike (docs/plans/2026-12-28-personal-settings-time-off-research.md). */
export default async function ProfilePage() {
  await requireAdmin()
  const ctx = await ctxFromSession()
  const me = await callApi(ctx, peopleMe, {}).catch(() => null)
  if (!me) redirect("/admin")
  const today = dayOf(ctx.now.toISOString(), TIME_ZONE)
  const requests = await callApi(ctx, scheduleTimeOffRequests, { from: today, personId: me.id })
  return (
    <ProfileLive
      me={{ id: me.id, name: me.name, email: me.email ?? "", phone: me.phone ?? "", startAddress: me.startAddress ?? "", role: me.role }}
      requests={requests.data.map(timeOffRequestOf)}
      today={today}
    />
  )
}
