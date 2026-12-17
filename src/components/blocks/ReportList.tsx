import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { focusRingClass } from "./option-styles"

// The list of reports on the Reports home (Dec 16 2026; Jobber lists its reports in groups, each a name and what it shows). One card; inside
// it each group is a small overline (Financial reports, Work reports, Client reports) over its reports, and each report is ONE row and one link: its
// name, one plain line saying the question it answers, and a chevron. The whole row is the target, 56px or taller. A report that is not built
// is simply not in the list, and a group with no reports is not drawn. With `onSelect` a row is a button (a prototype that keeps its place in
// state). Pure props, server-safe.

export interface ReportListItem {
  id: string
  name: string
  /** the question the report answers, one line */
  line: string
  href: string
  onSelect?: () => void
}

export interface ReportListGroup {
  title: string
  reports: readonly ReportListItem[]
}

const ROW = "group flex min-h-14 w-full cursor-pointer items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-row-hover"

function Row({ item }: { item: ReportListItem }) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block type-admin-section text-navy group-hover:underline">{item.name}</span>
        <span className="mt-0.5 block type-admin-body text-muted-foreground">{item.line}</span>
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </>
  )
  if (item.onSelect) {
    return (
      <button type="button" onClick={item.onSelect} data-slot="report-list-row" className={cn(ROW, focusRingClass)}>
        {body}
      </button>
    )
  }
  return (
    <Link href={item.href} data-slot="report-list-row" className={cn(ROW, focusRingClass)}>
      {body}
    </Link>
  )
}

export function ReportList({ groups, className }: { groups: readonly ReportListGroup[]; className?: string }) {
  const shown = groups.filter((g) => g.reports.length > 0)
  if (shown.length === 0) return null
  return (
    <nav data-slot="report-list" aria-label="Reports" className={cn("overflow-hidden rounded-lg border border-border bg-card shadow-sm", className)}>
      {shown.map((group) => (
        <section key={group.title} aria-label={group.title} className="border-b border-border last:border-b-0">
          <h2 className="px-5 pt-4 pb-1 type-admin-caption text-muted-foreground">{group.title}</h2>
          <ul className="divide-y divide-border">
            {group.reports.map((item) => (
              <li key={item.id}>
                <Row item={item} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  )
}
