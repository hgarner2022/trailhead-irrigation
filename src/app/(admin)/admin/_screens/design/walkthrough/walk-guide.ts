import type { Route } from "./routes"

// The admin walkthrough's guide (Hannah, Dec 1 2026: "click through everything from one place"). Who you are, then the steps in the order the work happens, each
// ONE plain sentence and where it goes. Pure data: the screen is WalkGuide.tsx. A step opens a route of the walkthrough, a screen that is not a route (Messages, the
// empty states) or, for the tech, a screen of the field view.

export type Who = "ryan" | "ryanField" | "tech"
export type ExtraKey = "messages" | "empty"
export type TechKey = "day" | "visit" | "paid" | "week" | "job" | "customer" | "notTheirs"

export type Target = { route: Route } | { extra: ExtraKey }
export interface OfficeStep {
  key: string
  label: string
  line: string
  to: Target
}
export interface TechStep {
  key: TechKey
  label: string
  line: string
}

export const WHO: { key: Who; label: string; line: string }[] = [
  { key: "ryan", label: "Ryan, the office", line: "You are Ryan. You run the office from the admin." },
  { key: "ryanField", label: "Ryan, in the field", line: "You are Ryan on your truck. Your own visits only, the same field view as a tech's; the office is one press away." },
  { key: "tech", label: "Tech Two, in the field", line: "You are Tech Two, in the field. You see only your own visits." },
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
  { key: "empty", label: "Empty states", line: "What a screen shows with nothing in it.", to: { extra: "empty" } },
  { key: "settings", label: "Settings", line: "People, services and time off.", to: { route: { screen: "settings" } } },
]

export const TECH_STEPS: TechStep[] = [
  { key: "day", label: "My day", line: "Your next visit. Press On my way." },
  { key: "visit", label: "At the visit", line: "The gate code, what is included, then Mark done." },
  { key: "paid", label: "Paid?", line: "How was it paid? Card first." },
  { key: "week", label: "My week", line: "The next seven days, read only." },
  { key: "job", label: "Your job page", line: "Your own visit: the gate code, Mark done, no refunds." },
  { key: "customer", label: "A customer's page", line: "No prices to change and no gate code." },
  { key: "notTheirs", label: "Not your visit", line: "Someone else's job reads as not found." },
]

/** Ryan in the field sees the field screens only, never a tech's "not your visit" or read-only pages: he owns them all. */
export const RYAN_FIELD_STEPS: TechStep[] = TECH_STEPS.filter((s) => ["day", "visit", "paid", "week"].includes(s.key))

/** The steps that go with who you are. */
export const stepsFor = (who: Who): { key: string; label: string; line: string }[] => (who === "ryan" ? OFFICE_STEPS : who === "ryanField" ? RYAN_FIELD_STEPS : TECH_STEPS)

/** The sentence under the steps: the step's own, or who you are before one is chosen. */
export function guideLine(who: Who, key: string | null): string {
  return stepsFor(who).find((s) => s.key === key)?.line ?? WHO.find((w) => w.key === who)!.line
}
