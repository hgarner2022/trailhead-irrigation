import type { SettingsChange } from "@/lib/admin/types"
import { LINE_NAMES } from "@/lib/jobs/lines"
import { monthDayOfDate, monthDayWords } from "@/lib/services-window"
import { SEASON_PASS_WORDS } from "@/lib/settings/season-windows"
import { CHANGE_ONLINE_WORDS } from "@/lib/portal/change-day"
import { COMPANY_WORDS } from "@/lib/settings/company"
import { zipFieldWords } from "@/lib/settings/service-area"
import { TOWN_NAMES, type Town } from "@/lib/admin/types"

/**
 * The change log's words. The reducers write their lines in the screen's own words, but a line the API logged from `settings.update` keeps
 * the key it changed ("windows.blowout.opensOn" from "2027-10-01" to "2027-10-05"). `changeWords` words a known key the way the Services
 * tab names it ("Fall blowout first bookable day from Oct 1 to Oct 5") and gives any other raw key plain words ("Billing due days"); a line
 * already in words passes through. `pendingLines` is what the SaveBar lists for the edits Save has not written yet.
 */

const KEY = /^[a-z][A-Za-z]*(\.[A-Za-z][A-Za-z0-9-]*)+$/
const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)
/** "dueDays" is "due days", "turn-on" stays "turn-on". */
const spaced = (part: string) => part.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()
/** "Oct 1" from "2027-10-01"; anything else as it is. */
const dayWords = (v: string) => {
  const md = monthDayOfDate(v)
  return md ? monthDayWords(md) : v
}

const WINDOW_LEAF: Record<string, string> = { opensOn: "first bookable day", closesOn: "last bookable day", leadWeeks: "lead time" }

/** A service's stored "online" and "active" lines in the words of the one choice the screen now shows ("Where it is offered"); the rows themselves are not changed. */
const ONLINE_NOW: Record<string, string> = { "Book a day": "Customers book it", "We quote": "Customers ask for a quote", Off: "No" }
function offeredWords(c: SettingsChange): SettingsChange | null {
  if (c.field.endsWith(" online") && c.from in ONLINE_NOW && c.to in ONLINE_NOW) return { ...c, field: `${c.field.slice(0, -" online".length)} offered online`, from: ONLINE_NOW[c.from]!, to: ONLINE_NOW[c.to]! }
  if (c.field.endsWith(" active") && /^(Yes|No)$/.test(c.from) && /^(Yes|No)$/.test(c.to)) return { ...c, field: `${c.field.slice(0, -" active".length)} offered` }
  return null
}

export function changeWords(c: SettingsChange): SettingsChange {
  if (!KEY.test(c.field)) return offeredWords(c) ?? c
  const parts = c.field.split(".")
  const window = parts[0] === "windows" && parts.length === 3 ? WINDOW_LEAF[parts[2]!] : undefined
  if (window) {
    const name = LINE_NAMES[parts[1] as keyof typeof LINE_NAMES] ?? sentence(spaced(parts[1]!))
    return { ...c, field: `${name} ${window}`, from: dayWords(c.from), to: dayWords(c.to) }
  }
  if (parts[0] === "seasonPass" && parts.length === 2 && parts[1]! in SEASON_PASS_WORDS) return { ...c, field: SEASON_PASS_WORDS[parts[1] as keyof typeof SEASON_PASS_WORDS] }
  if (parts[0] === "company" && parts.length === 2 && parts[1]! in COMPANY_WORDS) return { ...c, field: COMPANY_WORDS[parts[1] as keyof typeof COMPANY_WORDS] }
  if (parts[0] === "serviceArea" && parts.length === 2 && (TOWN_NAMES as readonly string[]).includes(parts[1]!)) return { ...c, field: zipFieldWords(parts[1] as Town) }
  if (parts[0] === "changeOnline" && parts.length === 2 && parts[1]! in CHANGE_ONLINE_WORDS) return { ...c, field: CHANGE_ONLINE_WORDS[parts[1] as keyof typeof CHANGE_ONLINE_WORDS] }
  return { ...c, field: sentence(parts.map(spaced).join(" ")), from: dayWords(c.from), to: dayWords(c.to) }
}

/** "Ryan Garner most repairs per day from 4 to 5": one line per field edited, from what it was at Save to what it is now. */
export function pendingLines(changes: SettingsChange[]): string[] {
  const byField = new Map<string, { from: string; to: string }>()
  for (const raw of changes) {
    const c = changeWords(raw)
    const seen = byField.get(c.field)
    byField.set(c.field, { from: seen ? seen.from : c.from, to: c.to })
  }
  return [...byField].filter(([, v]) => v.from !== v.to).map(([field, v]) => `${field} from ${v.from} to ${v.to}`)
}
