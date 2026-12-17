import type { ReportListGroup } from "@/components/blocks/ReportList"

// The reports of the prototype, by name (Dec 16 2026). One place holds each report's name, the one line that says the question it answers and
// its address, so the Reports home, each page's header and the way back can never disagree. A report that is not designed is not in here, and
// a group with nothing in it (Team, today) is not drawn.

export type ReportId = "money-in" | "who-owes-us" | "work" | "quotes" | "season-pass"

export const REPORTS: Record<ReportId, { name: string; line: string; href: string }> = {
  "money-in": { name: "Money in", line: "How much came in each month, against last year.", href: "/admin/reports/money-in" },
  "who-owes-us": { name: "Who owes us", line: "Unpaid invoices and finished jobs, by how late they are.", href: "/admin/reports/who-owes-us" },
  work: { name: "Work by service and town", line: "Which services and towns the work and the revenue come from.", href: "/admin/reports/work" },
  quotes: { name: "Quotes and requests", line: "How many requests and quotes turn into work.", href: "/admin/reports/quotes" },
  "season-pass": { name: "Season Pass", line: "This season against last, and which passes carried on.", href: "/admin/reports/season-pass" },
}

const GROUPS: readonly { title: string; ids: readonly ReportId[] }[] = [
  { title: "Money", ids: ["money-in", "who-owes-us"] },
  { title: "Work", ids: ["work"] },
  { title: "Customers", ids: ["quotes"] },
  { title: "Season Pass", ids: ["season-pass"] },
  { title: "Team", ids: [] },
]

/** the home's list; with `onOpen` a row is a button (the click-through story keeps its place in state) */
export const reportGroups = (onOpen?: (id: ReportId) => void): ReportListGroup[] =>
  GROUPS.map((g) => ({ title: g.title, reports: g.ids.map((id) => ({ id, ...REPORTS[id], ...(onOpen ? { onSelect: () => onOpen(id) } : {}) })) }))

/** a report page's way back, always the Reports home */
export const reportsCrumb = (onBack?: () => void) => ({ label: "Reports", href: "/admin/reports", ...(onBack ? { onClick: onBack } : {}) })

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
