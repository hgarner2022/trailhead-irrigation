import type { SeasonTiming } from "@/lib/settings/season-windows"
import "server-only"
import { preferencePhrase } from "@/lib/admin/format"
import { SCHEDULE_NOTE } from "@/lib/booking/pass-words"
import type { TimingPreference } from "@/lib/admin/types"

// "other" is the kind of a service added in Settings: a message says "your visit", never "your other".
const KIND_NAME: Record<string, string> = { "turn-on": "spring turn-on", inspection: "mid-season inspection", blowout: "fall blowout", repair: "sprinkler repair", other: "visit" }
export const kindName = (kind: string) => KIND_NAME[kind] ?? kind

export const dollars = (n: number) => `$${n.toLocaleString("en-US")}`

interface NextVisit {
  kind: string
  status: string
  scheduledOn: string | null
  preference: TimingPreference | null
}

const longDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })

/** "Your fall blowout is Tuesday, October 6." or, with no day yet, "Your fall blowout is planned for early October."; empty when no visit is left, so a receipt says nothing about a next one. */
export function nextVisitLine(visits: NextVisit[], timing?: SeasonTiming): string {
  const order = ["turn-on", "inspection", "blowout"]
  const next = visits
    .filter((v) => order.includes(v.kind) && !["completed", "cancelled", "skipped"].includes(v.status))
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0]
  if (!next) return ""
  const name = kindName(next.kind)
  if (next.scheduledOn) return `Your ${name} is ${longDay(next.scheduledOn)}.`
  if (next.preference && (next.kind === "turn-on" || next.kind === "blowout")) return `Your ${name} is planned for ${preferencePhrase(next.kind, next.preference, timing)}. ${SCHEDULE_NOTE}`
  return `Your ${name} is unscheduled. ${SCHEDULE_NOTE}`
}
