import type { SettingsChange } from "@/lib/admin/types"
import { TOWN_NAMES } from "@/lib/admin/types"
import { EDITABLE_MESSAGES } from "@/emails/editable"
import { COMPANY_WORDS } from "@/lib/settings/company"
import { SERVICE_ABSENT, SERVICE_PRESENT } from "@/lib/services"
import { SEASON_PASS_WORDS } from "@/lib/settings/season-windows"
import { zipFieldWords } from "@/lib/settings/service-area"
import { BILLING_WORDS } from "../settings-billing"

/**
 * Which Settings entry a change log line belongs to, so each entry's "Changes" lists its own lines and no other entry's (the owner, Dec 26 2026: a People
 * line, "Hannah Garner takes visits", was under Services). The `settings_change` row has no column for it: a line is the field in words (or the raw key
 * `settings.update` logged), so it is read from those words, in this order: the API's key ("billing.dueDays"), the fixed words an entry logs, the name the
 * line starts with (a person, a service), then what the line ends with ("working days" is a person's, "per extra zone" a service's). A line no entry owns
 * (a setting with no entry on this screen, or words nothing here writes any more) answers null and is listed nowhere. Pure.
 */
export type ChangeEntry = "people" | "services" | "billing" | "messages" | "keys" | "company" | "serviceArea"

export interface ChangeNames {
  /** the people's names as they are now */
  people: readonly string[]
  /** the services' names as they are now, a banded service's rows ("Spring turn-on, up to 8 zones") and its folded name ("Spring turn-on") */
  services: readonly string[]
}

/** The first part of a raw key and the entry that edits it. */
const KEY_ENTRY: Record<string, ChangeEntry> = { billing: "billing", messages: "messages", seasonPass: "services", windows: "services", changeOnline: "services", company: "company", serviceArea: "serviceArea" }
const RAW_KEY = /^[a-z][A-Za-z]*(\.[A-Za-z][A-Za-z0-9-]*)+$/

const FIXED: ReadonlyMap<string, ChangeEntry> = new Map<string, ChangeEntry>([
  ["API keys", "keys"],
  ["People", "people"],
  ["Services", "services"],
  ...Object.values(SEASON_PASS_WORDS).map((w) => [w, "services"] as const),
  ...Object.values(COMPANY_WORDS).map((w) => [w, "company"] as const),
  ...Object.values(BILLING_WORDS).map((w) => [w, "billing"] as const),
  ...TOWN_NAMES.map((t) => [zipFieldWords(t), "serviceArea"] as const),
  ...EDITABLE_MESSAGES.map((m) => [m.name, "messages"] as const),
])

/** What only a person's line ends with (`personLeaves`, settings-people.ts, time off). */
const PERSON_ENDS = [" email", " phone", " role", " takes visits", " schedule label", " Jobber user", " calendar sync", " working days", " hours", " per day", " season from", " season to", " start point", " time off"]
/** What only a service's line ends with (`serviceLeaves`, `SERVICE_WORDS`, the checklist). */
const SERVICE_ENDS = [" what's included", " price", " included zones", " per extra zone", " minutes", " online", " taxable", " active", " bookable from", " bookable to", " checklist", " first bookable day", " last bookable day", " lead time"]

const startsWithName = (field: string, names: readonly string[]) => names.some((n) => n && (field === n || field.startsWith(`${n} `)))

export function entryOfChange(change: Pick<SettingsChange, "field" | "from" | "to">, names: ChangeNames): ChangeEntry | null {
  const { field } = change
  // the API's key: "billing.dueDays", "messages.day-before:sms.body" (a message's slot carries a colon)
  const head = field.includes(".") ? KEY_ENTRY[field.split(".")[0]!] : undefined
  if (head) return head
  if (RAW_KEY.test(field)) return null
  const fixed = FIXED.get(field)
  if (fixed) return fixed
  // a deleted record is logged under its own name, which may be a person's or start with a service's: no entry owns it
  if (change.to === "Deleted" && ["Customer", "Quote", "Request"].includes(change.from)) return null
  // a service added or deleted is logged under its name alone ("Drip check" from "Not a service" to "Added")
  if (change.from === SERVICE_ABSENT || change.from === SERVICE_PRESENT) return "services"
  // a person added or removed is logged under the name alone ("Tech Two" from "Not on the team" to "Added")
  if (change.to === "Added" || change.to === "Removed") if (change.from === "Not on the team" || change.from === "On the team") return "people"
  if (PERSON_ENDS.some((end) => field.endsWith(end))) return "people"
  if (SERVICE_ENDS.some((end) => field.endsWith(end))) return "services"
  // "<name> name" is both a person's and a service's: the name it starts with, or the one it was changed to, says which
  if (startsWithName(field, names.services) || names.services.includes(change.to)) return "services"
  if (startsWithName(field, names.people) || names.people.includes(change.to)) return "people"
  return null
}

/** The lines of one entry, in the order given. */
export const changesOfEntry = <C extends Pick<SettingsChange, "field" | "from" | "to">>(changes: readonly C[], entry: ChangeEntry, names: ChangeNames): C[] => changes.filter((c) => entryOfChange(c, names) === entry)
