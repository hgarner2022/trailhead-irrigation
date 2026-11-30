import type { ReactNode } from "react"
import type { WeekDay } from "./field-model"
import { FieldShell, type FieldTab } from "./FieldShell"
import { RouteList } from "./RouteList"

// The tech's next days, read only (docs/audit/2026-11-30/field-app.md, sketch 5; Storybook only): the Schedule tab of the field view. Each day is its
// written date over its visits in route order, by street, service and window; a day with nothing booked says "No visits yet." (the one zero phrase) and keeps its place so
// the week reads as a week. Nothing on it opens or moves: moving a visit is the office's work.

export interface MyWeekScreenProps {
  days: WeekDay[]
  onTab?: (tab: FieldTab) => void
  status?: ReactNode
}

export function MyWeekScreen({ days, onTab, status }: MyWeekScreenProps) {
  return (
    <FieldShell title="Schedule" status={status} tab="schedule" onTab={onTab}>
      {days.map((d) => (
        <section key={d.day} aria-labelledby={`field-week-${d.day}`} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id={`field-week-${d.day}`} className="type-admin-card text-navy">
              {d.dayWords}
            </h2>
            {d.rows.length === 0 && <p className="text-lg text-muted-foreground">No visits yet.</p>}
          </div>
          {d.rows.length > 0 && <RouteList rows={d.rows} readOnly label={d.dayWords} />}
        </section>
      ))}
    </FieldShell>
  )
}
