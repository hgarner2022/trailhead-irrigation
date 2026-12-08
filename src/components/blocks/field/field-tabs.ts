import { CalendarDays, House, MessageSquare, Search, type LucideIcon } from "lucide-react"

// The phone app's one tab bar, the same for both roles (docs/plans/2026-12-02-field-app-holistic-design.md, 5.2; Hannah, Dec 3 2026: do it the way Jobber does): Home, Schedule, Search, Messages. No Timesheet, ever.
// Every tab is an icon AND a label. A count belongs to Messages only (the conversations waiting on you).

export type FieldTabId = "home" | "schedule" | "search" | "messages"
export type FieldRole = "admin" | "tech"

export interface FieldTab {
  id: FieldTabId
  label: string
  icon: LucideIcon
}

const TABS: readonly FieldTab[] = [
  { id: "home", label: "Home", icon: House },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
  { id: "search", label: "Search", icon: Search },
  { id: "messages", label: "Messages", icon: MessageSquare },
]

export const fieldTabSpec = (_role: FieldRole): readonly FieldTab[] => TABS
