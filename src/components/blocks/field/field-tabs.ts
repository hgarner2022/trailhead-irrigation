import { Briefcase, CalendarDays, Ellipsis, House, ListChecks, type LucideIcon } from "lucide-react"

// The phone app's two tab bars from ONE spec (docs/plans/2026-12-02-field-app-holistic-design.md, 5.2; Hannah, Dec 2 2026): Ryan is Home, Schedule, Jobs, Needs action, More; a tech is Home, Schedule, Needs action (one Home for both, Dec 3 2026: a tech's is only his own visits).
// Every tab is an icon AND a label. A count belongs to Needs action only.

export type FieldTabId = "home" | "schedule" | "jobs" | "needs" | "more"
export type FieldRole = "admin" | "tech"

export interface FieldTab {
  id: FieldTabId
  label: string
  icon: LucideIcon
}

const TAB: Record<FieldTabId, FieldTab> = {
  home: { id: "home", label: "Home", icon: House },
  schedule: { id: "schedule", label: "Schedule", icon: CalendarDays },
  jobs: { id: "jobs", label: "Jobs", icon: Briefcase },
  needs: { id: "needs", label: "Needs action", icon: ListChecks },
  more: { id: "more", label: "More", icon: Ellipsis },
}

export const fieldTabSpec = (role: FieldRole): readonly FieldTab[] => (role === "admin" ? [TAB.home, TAB.schedule, TAB.jobs, TAB.needs, TAB.more] : [TAB.home, TAB.schedule, TAB.needs])
