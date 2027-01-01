import "server-only"
import type { Metadata } from "next"
import { SettingsScreen } from "@/app/(admin)/admin/_screens/SettingsScreen"
import { getAdminData } from "@/lib/admin/data"
import { redirect } from "next/navigation"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { createApiKey, removeService, revokeApiKey, saveSettings } from "../actions"
import { loadKeys } from "../settings-keys"
import { addTimeOff, answerTimeOff, removeTimeOff } from "../time-off-actions"
import { removePersonPhoto, setPersonPhoto } from "../person-photo-actions"

export const metadata: Metadata = { title: "Settings" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

const actions = { save: saveSettings, createKey: createApiKey, revokeKey: revokeApiKey, removeService }
const timeOffActions = { add: addTimeOff, remove: removeTimeOff, answer: answerTimeOff }
const photoActions = { set: setPersonPhoto, remove: removePersonPhoto }

export default async function SettingsPage({ searchParams }: { searchParams?: Promise<{ person?: string }> } = {}) {
  const principal = await requireAdmin()
  // Settings (services, billing, messages, API keys, people and roles) is admin-only: a tech is sent Home, and the API refuses the calls too.
  if (!isAdminRole(principal.role)) redirect("/admin")
  const [data, keys, { person }] = await Promise.all([getAdminData("live"), loadKeys(principal), searchParams ?? Promise.resolve({} as { person?: string })])
  // `?person=<id>` opens that person's page (Home's time off row, a link); the signed-in admin's own page says "you".
  const me = data.settings.people.find((p) => p.email?.toLowerCase() === principal.email.toLowerCase())
  return <SettingsScreen data={data} today={new Date().toISOString()} who={principal.email} keys={keys} actions={actions} timeOffActions={timeOffActions} photoActions={photoActions} places="google" defaultPerson={data.settings.people.some((p) => p.id === person) ? person : undefined} meId={me?.id} />
}
