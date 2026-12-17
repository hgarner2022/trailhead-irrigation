import type { ReportListGroup } from "@/components/blocks/ReportList"

// The reports, by name. The names and the three groups are Jobber's own (the owner, Dec 16 2026): Financial reports, Work reports, Client
// reports. One place holds each report's name, the one plain line under it and its address, so the Reports home, each page's header and the
// way back can never disagree. LIVE_REPORTS are the ones the real admin has, and the live home lists only those: all five since Dec 17 2026.
// A group with nothing in it is not drawn.

export type ReportId = "revenue" | "aged-receivables" | "products-services" | "quotes" | "season-pass"

export const REPORTS: Record<ReportId, { name: string; line: string; href: string }> = {
  revenue: { name: "Revenue", line: "What came in each month, against last year.", href: "/admin/reports/revenue" },
  "aged-receivables": { name: "Aged receivables", line: "Unpaid invoices and finished jobs, by how late they are.", href: "/admin/reports/aged-receivables" },
  "products-services": { name: "Products and services", line: "Which services and towns the work comes from.", href: "/admin/reports/products-and-services" },
  quotes: { name: "Quotes", line: "How many requests and quotes turn into work.", href: "/admin/reports/quotes" },
  "season-pass": { name: "Season Pass", line: "This season against last, and which passes carried on.", href: "/admin/reports/season-pass" },
}

/** every report, in the home's order */
export const ALL_REPORTS: readonly ReportId[] = ["revenue", "aged-receivables", "products-services", "season-pass", "quotes"]
/** the reports the real admin has: all five since Dec 17 2026 (the owner reviewed the last three and said yes) */
export const LIVE_REPORTS: readonly ReportId[] = ALL_REPORTS

/** the six towns, in the order the reports list them */
export const TOWNS = ["Erie", "Longmont", "Lafayette", "Louisville", "Broomfield", "Firestone"] as const

const GROUPS: readonly { title: string; ids: readonly ReportId[] }[] = [
  { title: "Financial reports", ids: ["revenue", "aged-receivables"] },
  { title: "Work reports", ids: ["products-services", "season-pass"] },
  { title: "Client reports", ids: ["quotes"] },
]

/** the home's list of the reports in `ids`; with `onOpen` a row is a button (the click-through story keeps its place in state) */
export const reportGroups = (onOpen?: (id: ReportId) => void, ids: readonly ReportId[] = ALL_REPORTS): ReportListGroup[] =>
  GROUPS.map((g) => ({ title: g.title, reports: g.ids.filter((id) => ids.includes(id)).map((id) => ({ id, ...REPORTS[id], ...(onOpen ? { onSelect: () => onOpen(id) } : {}) })) }))

/** a report page's way back, always the Reports home */
export const reportsCrumb = (onBack?: () => void) => ({ label: "Reports", href: "/admin/reports", ...(onBack ? { onClick: onBack } : {}) })

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
