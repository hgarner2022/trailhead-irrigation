import type { Route } from "./routes"
import { EMPTY, EMPTY_GROUP, type EmptyKey } from "./empty-screens"

// The admin walkthrough's guide (Hannah, Dec 1 2026: "click through everything from one place"). Who you are, then the steps in the order the work happens, each
// ONE plain sentence and where it goes. Pure data: the screen is WalkGuide.tsx. A step opens a route of the walkthrough, a screen that is not a route (Messages, the
// empty states) or, for the tech, a screen of the field view.

export type Who = "ryan" | "ryanField" | "tech"
export type ExtraKey = "messages" | "empty"
export type TechKey = "day" | "visit" | "paid" | "week" | "talk" | "more" | "job" | "customer" | "notTheirs" | "pastWindow" | "nothingToday" | "allDone" | "nothingAhead"

export type Target = { route: Route } | { extra: ExtraKey; which?: EmptyKey }
export interface OfficeStep {
  key: string
  label: string
  line: string
  to: Target
  /** a heading the guide draws over this step and the ones after it; none means the main list */
  group?: string
}
export interface TechStep {
  key: TechKey
  label: string
  line: string
  group?: string
}

export const WHO: { key: Who; label: string; line: string }[] = [
  { key: "ryan", label: "Ryan, the office", line: "You are Ryan. You run the office from the admin." },
  { key: "ryanField", label: "Ryan, in the field", line: "You are Ryan on your truck. Your own visits only, the same field view as a tech's; the office is one press away." },
  { key: "tech", label: "Tech Two, in the field", line: "You are Tech Two, in the field. You see only your own schedule and your own customers, and can do everything an admin can. Settings, People, API keys and Reports are on the desktop, for an admin." },
]

export const OFFICE_STEPS: OfficeStep[] = [
  { key: "home", label: "Home", line: "Today's visits and what needs you.", to: { route: { screen: "home" } } },
  { key: "requests", label: "Requests", line: "Someone asked for work. Open Rosa Delgado and press Send a quote.", to: { route: { screen: "requests" } } },
  { key: "quotes", label: "Quotes", line: "Price the quote, send it, then Mark approved. The job is made then.", to: { route: { screen: "quotes" } } },
  { key: "jobs", label: "Jobs", line: "Open Andrea Dalton's repair.", to: { route: { screen: "job", id: "andrea-repair" } } },
  { key: "schedule", label: "Schedule", line: "Give a job a day. Click a visit to edit it.", to: { route: { screen: "schedule" } } },
  { key: "visit", label: "The visit", line: "On the job page: Schedule, then Mark done.", to: { route: { screen: "job", id: "andrea-repair" } } },
  { key: "invoice", label: "Invoices", line: "Send the invoice, then open it.", to: { route: { screen: "invoices" } } },
  { key: "payment", label: "Payment", line: "This is the receipt Andrea gets after a check.", to: { route: { screen: "receipt", id: "check|2210" } } },
  { key: "customers", label: "Customers", line: "Every name opens a customer page.", to: { route: { screen: "customers" } } },
  { key: "messages", label: "Messages", line: "Every text and email a customer gets.", to: { extra: "messages" } },
  { key: "settings", label: "Settings", line: "People, services and time off.", to: { route: { screen: "settings" } } },
  { key: "empty", label: "All empty screens", line: "What a screen shows with nothing in it.", to: { extra: "empty" }, group: EMPTY_GROUP },
  ...EMPTY.map((e): OfficeStep => ({ key: `empty-${e.value}`, label: e.label, line: "This screen with nothing in it.", to: { extra: "empty", which: e.value } })),
]

export const TECH_STEPS: TechStep[] = [
  { key: "day", label: "My day", line: "Your next visit. Press On my way." },
  { key: "visit", label: "At the visit", line: "The gate code, what is included, then Mark done." },
  { key: "paid", label: "Paid?", line: "How was it paid? Card first." },
  { key: "week", label: "My week", line: "The next seven days, your own visits." },
  { key: "talk", label: "Messages", line: "What your customers were sent and how it went. Open one and press Send a message." },
  { key: "more", label: "More", line: "Customers, Requests, Quotes, Jobs, Invoices, your notifications and Sign out. Reports and Settings are on the desktop." },
  { key: "job", label: "Your job page", line: "Your own visit: the gate code, Mark done, and every action an admin has." },
  { key: "customer", label: "A customer's page", line: "Every action, and no gate code." },
  { key: "pastWindow", label: "Past its window", line: "A visit that is late." },
  { key: "nothingToday", label: "Nothing booked today", line: "Your day with no visits.", group: EMPTY_GROUP },
  { key: "allDone", label: "Every visit done", line: "Your day when the last visit is done." },
  { key: "nothingAhead", label: "Nothing ahead", line: "Your week with no visits." },
  { key: "notTheirs", label: "Not your visit", line: "Someone else's job reads as not found." },
]

/** Ryan in the field sees the field screens only, never a tech's "not your visit": he owns them all. */
export const RYAN_FIELD_STEPS: TechStep[] = TECH_STEPS.filter((s) => ["day", "visit", "paid", "week", "talk", "more"].includes(s.key))

/** The steps that go with who you are. */
export const stepsFor = (who: Who): { key: string; label: string; line: string }[] => (who === "ryan" ? OFFICE_STEPS : who === "ryanField" ? RYAN_FIELD_STEPS : TECH_STEPS)

/** The sentence under the steps: the step's own, or who you are before one is chosen. */
export function guideLine(who: Who, key: string | null): string {
  return stepsFor(who).find((s) => s.key === key)?.line ?? WHO.find((w) => w.key === who)!.line
}

/** The steps under their headings: the main list first, then each group a step opens. */
export function groupsOf(steps: { key: string; label: string; group?: string }[]): { title: string | null; steps: typeof steps }[] {
  const out: { title: string | null; steps: typeof steps }[] = []
  let title: string | null = null
  for (const s of steps) {
    if (s.group) title = s.group
    const last = out[out.length - 1]
    if (last && last.title === title) last.steps.push(s)
    else out.push({ title, steps: [s] })
  }
  return out
}
