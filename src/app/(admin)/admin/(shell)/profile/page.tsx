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
import { getAdminData } from "@/lib/admin/data"
import { isAdminRole } from "@/lib/roles"
import { SettingsScreen } from "@/app/(admin)/admin/_screens/SettingsScreen"
import { createApiKey, revokeApiKey, saveSettings } from "../actions"
import { removePersonPhoto, setPersonPhoto } from "../person-photo-actions"
import { addTimeOff, answerTimeOff, removeTimeOff } from "../time-off-actions"

export const metadata: Metadata = { title: "Profile" }
export const dynamic = "force-dynamic"

const photoActions = { set: setPersonPhoto, remove: removePersonPhoto }
const timeOffActions = { add: addTimeOff, remove: removeTimeOff, answer: answerTimeOff }
// the whole Save of Settings, which writes only what changed: here, this one person (the key actions are never reached from this page)
const adminActions = { save: saveSettings, createKey: createApiKey, revokeKey: revokeApiKey }

/**
 * The signed-in person's own page, an admin's and a tech's alike (docs/plans/2026-12-28-personal-settings-time-off-research.md). ONE page per person
 * (docs/plans/2027-01-01-profile-and-company-settings-research.md): an admin gets the person page Settings, People opens, on their own row, so role and
 * schedule are there too; a tech gets their own details, photo, start point and time off requests, and nothing of the admin's part.
 */
export default async function ProfilePage() {
  const principal = await requireAdmin()
  const ctx = await ctxFromSession()
  const me = await callApi(ctx, peopleMe, {}).catch(() => null)
  if (!me) redirect("/admin")
  if (isAdminRole(principal.role)) {
    const data = await getAdminData("live")
    if (data.settings.people.some((p) => p.id === me.id))
      return <SettingsScreen data={data} today={ctx.now.toISOString()} who={principal.email} actions={adminActions} timeOffActions={timeOffActions} photoActions={photoActions} places="google" profileOf={me.id} />
  }
  const today = dayOf(ctx.now.toISOString(), TIME_ZONE)
  const requests = await callApi(ctx, scheduleTimeOffRequests, { from: today, personId: me.id })
  return (
    <ProfileLive
      me={{ id: me.id, name: me.name, email: me.email ?? "", phone: me.phone ?? "", startAddress: me.startAddress ?? "", role: me.role, photo: me.photo, takesVisits: Boolean(me.truck) }}
      requests={requests.data.map(timeOffRequestOf)}
      today={today}
    />
  )
}
