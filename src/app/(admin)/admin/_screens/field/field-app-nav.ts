// The phone app's places, as pure data (Dec 3 2026, Jobber's navigation): which tab is lit for each screen, the Search tab's chips and its recent customers.
import type { FieldTabId } from "@/components/blocks/field"
import type { Route } from "../design/walkthrough/routes"
import { customerIdOf } from "../design/walkthrough/jobs-data"
import type { FieldStop } from "./field-model"

export type Tab = "home" | "day" | "schedule" | "messages" | "search"
export type Screen =
  | { at: "notifications" }
  | { at: "activity" }
  | { at: "needs"; kind?: string }
  | { at: "thread"; id: string; from?: string; /** the reply box takes the focus (the Text button of a stop, a customer or a job) */ focus?: boolean }
  | { at: "tab"; tab: Tab }
  | { at: "visit"; id: string; back?: Screen }
  | { at: "paid"; id: string; back?: Screen }
  | { at: "office"; route: Route }

export const FRAME_TAB: Record<Tab, FieldTabId> = { home: "home", day: "schedule", schedule: "schedule", messages: "messages", search: "search" }

/** The lit tab: a tab's own; Home for what opens from Home (Activity, Needs action, Notifications); Messages for a thread; Search for the lists and the records it leads to; Schedule for a stop. */
export function frameTabOf(screen: Screen): FieldTabId {
  switch (screen.at) {
    case "tab": return FRAME_TAB[screen.tab]
    case "activity":
    case "needs":
    case "notifications": return "home"
    case "thread": return "messages"
    case "office": return "search"
    default: return "schedule"
  }
}

/** The lists a chip leads to: an admin has all five, a tech only the customers and jobs tied to his own visits. */
export function chipsFor(role: "admin" | "tech"): { id: string; label: string }[] {
  const all = [{ id: "customers", label: "Customers" }, { id: "requests", label: "Requests" }, { id: "quotes", label: "Quotes" }, { id: "jobs", label: "Jobs" }, { id: "invoices", label: "Invoices" }]
  return role === "admin" ? all : all.filter((c) => c.id === "customers" || c.id === "jobs")
}

/** The customers this person saw most recently: today's finished visits (the last one first), then the visits still to come, one row per customer, at most six. */
export function recentCustomers(stops: readonly FieldStop[], day: string): { id: string; name: string; line: string }[] {
  const done = stops.filter((s) => s.done && s.day === day).reverse()
  const ahead = stops.filter((s) => !s.done && s.day === day)
  const seen = new Set<string>()
  return [...done, ...ahead].flatMap((s) => {
    const id = customerIdOf(s.customer)
    if (seen.has(id)) return []
    seen.add(id)
    return [{ id, name: s.customer, line: `${s.street}, ${s.town}` }]
  }).slice(0, 6)
}

/** The name of the place a visit page was opened from, as that place's own title says it: the back link reads it (Home, Schedule, Activity, Search, Messages); "Schedule" when the visit was opened with no place before it. */
export function backWords(from: Screen | undefined): string {
  if (!from) return "Schedule"
  switch (from.at) {
    case "tab": return from.tab === "home" ? "Home" : from.tab === "search" ? "Search" : from.tab === "messages" ? "Messages" : "Schedule"
    case "activity": return "Activity"
    case "needs": return "Home"
    case "thread": return "Messages"
    case "office": return "Search"
    default: return "Schedule"
  }
}
