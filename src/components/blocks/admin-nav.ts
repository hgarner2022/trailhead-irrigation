import { Briefcase, CalendarCheck, CalendarDays, FileText, Inbox, LayoutDashboard, Receipt, Search, Settings2, TrendingUp, Users, type LucideIcon } from "lucide-react"
import type { AdminSection } from "./AdminShell"

// The admin's navigation, once, in ONE order (Hannah, Nov 25 2026): Home, Schedule, Customers, Requests, Quotes, Jobs, Invoices, Reports,
// Settings. Who, then the work in the order it happens (a request becomes a quote, a quote a job, a job an invoice), then the two back-office
// screens. The rail on a laptop, the phone's bottom bar and its More sheet, the prototype walkthrough and every story read this list and nothing
// else; nobody patches it. A customer has jobs, a job is done in visits and the Schedule says when, so Visits is not a destination: its grid is
// the Schedule's List view and `/admin/visits` redirects there.

export interface NavItem {
  id: AdminSection
  label: string
  href: string
  icon: LucideIcon
}

export const NAV: readonly NavItem[] = [
  { id: "home", label: "Home", href: "/admin", icon: LayoutDashboard },
  { id: "schedule", label: "Schedule", href: "/admin/schedule", icon: CalendarDays },
  { id: "customers", label: "Customers", href: "/admin/customers", icon: Users },
  { id: "requests", label: "Requests", href: "/admin/requests", icon: Inbox },
  { id: "quotes", label: "Quotes", href: "/admin/quotes", icon: FileText },
  { id: "jobs", label: "Jobs", href: "/admin/jobs", icon: Briefcase },
  { id: "invoices", label: "Invoices", href: "/admin/invoices", icon: Receipt },
  { id: "reports", label: "Reports", href: "/admin/reports", icon: TrendingUp },
  { id: "settings", label: "Settings", href: "/admin/settings", icon: Settings2 },
]

/**
 * Requests, Quotes and Invoices have a page in the prototype and not yet in the live app, so an item is drawn only by a shell that was given it
 * (`AdminShell`'s `requests`, `quotes` and `invoices`). The order never changes: the live rail is the same list with those three left out.
 */
export interface NavHas {
  requests?: boolean
  quotes?: boolean
  invoices?: boolean
  /** the signed-in person is a tech: the admin-only pages (`ADMIN_ONLY`) are not drawn */
  tech?: boolean
  /** pages this shell does not have at all */
  without?: readonly AdminSection[]
}
/** Admin only (docs/ROLES.md): Reports and Settings (People and roles, API keys live in Settings). A tech's rail and More sheet leave them out; a direct link answers "That page is not yours." */
export const ADMIN_ONLY: readonly AdminSection[] = ["reports", "settings"]
const OPTIONAL: readonly AdminSection[] = ["requests", "quotes", "invoices"]

/** The rail's items: `NAV` in its one order, without the pages this shell does not have. */
export function railItems(has: NavHas = {}): readonly NavItem[] {
  return NAV.filter((n) => (!OPTIONAL.includes(n.id) || Boolean(has[n.id as keyof NavHas])) && !(has.tech && ADMIN_ONLY.includes(n.id)) && !(has.without ?? []).includes(n.id))
}

/**
 * The phone's bottom bar: Home, Schedule, Customers, Jobs, then More. Five places is what fits with labels at 375px, and these four are what is
 * opened from a truck: today, the week, a person, the work. Requests, Quotes and Invoices are desk work done a few times a day, so they are one
 * tap further, in More, with their counts (the count of new requests is also on the More button, so nothing new is hidden).
 */
const TAB_IDS: readonly AdminSection[] = ["home", "schedule", "customers", "jobs"]
export const TAB_ITEMS: readonly NavItem[] = NAV.filter((n) => TAB_IDS.includes(n.id))

/**
 * A person who takes visits (Ryan runs a truck as well as the office; any admin or tech with a schedule label) gets the SAME bar with My day in Home's place
 * (Dec 1 2026, one shell: the field app has no tab bar of its own). My day is their own visits; Schedule and Jobs still follow the role's visibility.
 */
export const mineItems = (): readonly NavItem[] => TAB_ITEMS.map((n) => (n.id === "home" ? { ...n, label: "My day", href: FIELD_DAY, icon: CalendarCheck } : n))

/**
 * The field app's bar (decided Dec 2 2026, docs/plans/2026-12-02-field-jtbd-research.md). ONE place for work, **Schedule**, which opens on today, and **Inbox**, everything that needs an answer.
 * A tech has those two and nothing else; an admin adds **Search** (one press when the phone rings) and **More** (Customers, Requests, Quotes, Jobs, Invoices, Notifications, Sign out). Reports and Settings are not in the app
 * at all (`FIELD_WITHOUT`): they are the desktop admin's. This list is the ONE config of the bar: a screen never assumes its length or order.
 */
export const FIELD_DAY = "/admin/field"
export const FIELD_INBOX = "/admin/field/inbox"
const FIELD_SCHEDULE: NavItem = { id: "schedule", label: "Schedule", href: FIELD_DAY, icon: CalendarDays }
const FIELD_INBOX_TAB: NavItem = { id: "messages", label: "Inbox", href: FIELD_INBOX, icon: Inbox }
const FIELD_SEARCH: NavItem = { id: "search", label: "Search", href: "#search", icon: Search }
export const fieldTabs = (role: "admin" | "tech"): readonly NavItem[] => (role === "admin" ? [FIELD_SCHEDULE, FIELD_INBOX_TAB, FIELD_SEARCH] : [FIELD_SCHEDULE, FIELD_INBOX_TAB])
export const FIELD_WITHOUT: readonly AdminSection[] = ["home", "reports", "settings"]

/** The phone's More sheet: everything of the rail that is not a tab, in the rail's order. */
export function moreItems(has: NavHas = {}, tabIds: readonly AdminSection[] = TAB_IDS): readonly NavItem[] {
  return railItems(has).filter((n) => !tabIds.includes(n.id))
}

/**
 * The crumb above a record page's title (Hannah, Nov 25 2026): it names the PARENT LIST, the rail item the record belongs to ("‹ Jobs", "‹ Invoices",
 * "‹ Customers"), and goes to that list. Never the record or the screen the reader just left: the browser's Back does that. A page asks here,
 * so a crumb can only ever be one of the rail's own lists, with the rail's own word and address.
 */
export function listCrumb(section: AdminSection): { label: string; href: string } {
  const item = NAV.find((n) => n.id === section)!
  return { label: item.label, href: item.href }
}
