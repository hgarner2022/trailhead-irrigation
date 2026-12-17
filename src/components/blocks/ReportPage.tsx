import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { PageHeader } from "./PageHeader"
import { TextLink } from "./TextLink"

// The frame of ONE report (Reports, Dec 16 2026; Jobber's model: each report is its own page with a date range, filters, totals and a table).
// Top to bottom: the way back to Reports, the page header (the report's name and the question it answers), one row of controls (the date range
// first, then the view switch and any filter chips), one quiet line that says how the report counts ("Counted the day it is paid."), then the
// report's own totals, chart and table. Every report says how it counts, because money in and work done are counted on different days and are
// never mixed (decision 1). A report has no filled button: Export is the table's own outline button. Pure props, server-safe.

export interface ReportPageProps {
  /** the report's name: "Money in" */
  title: string
  /** the question it answers, in one line */
  question?: string
  /** the way back: `{ label: "Reports", href: "/admin/reports" }`; with `onClick` it is a button (a prototype that keeps its place in state) */
  crumb?: { label: string; href: string; onClick?: () => void }
  /** the `DateRangeField` (or a season switch): what the whole page is counted over */
  range?: ReactNode
  /** the view switch and filter chips, after the range */
  controls?: ReactNode
  /** how the report counts, one sentence */
  counted?: string
  children: ReactNode
  className?: string
}

export function ReportPage({ title, question, crumb, range, controls, counted, children, className }: ReportPageProps) {
  return (
    <div data-slot="report-page" className={cn("flex flex-col gap-4", className)}>
      <PageHeader title={title} context={question} className="mb-0" />
      {crumb &&
        (crumb.onClick ? (
          <TextLink onClick={crumb.onClick} className="-my-2 -ml-1 flex w-fit justify-start gap-0 px-1 type-admin-body">
            <span aria-hidden>‹&nbsp;</span>
            {crumb.label}
          </TextLink>
        ) : (
          <TextLink href={crumb.href} className="-my-2 -ml-1 flex w-fit justify-start gap-0 px-1 type-admin-body">
            <span aria-hidden>‹&nbsp;</span>
            {crumb.label}
          </TextLink>
        ))}
      {(range || controls) && (
        <div data-slot="report-controls" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {range}
          {controls && <div className="flex flex-wrap items-center gap-2">{controls}</div>}
        </div>
      )}
      {counted && (
        <p data-slot="report-counted" className="type-admin-meta text-muted-foreground">
          {counted}
        </p>
      )}
      {children}
    </div>
  )
}
