"use client"

import { useState, type HTMLAttributes, type ReactElement, type ReactNode } from "react"
import { GripVertical } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { EmptyState } from "./EmptyState"
import { SegmentedControl } from "./SegmentedControl"
import { SidePanel } from "./SidePanel"
import type { UnscheduledJob } from "./scheduler-panels-types"
import { sortJobs, type UnscheduledSort } from "./unscheduled-model"
import { WorklistBody, WorklistToolbar, useWorklist, type WorklistOptions } from "./UnscheduledWorklist"

// The Schedule's side list of jobs with no day (docs/plans/2026-11-25-scheduler-design.md, 7.6): the count in the heading, a sort (Oldest, Newest, Name), and per row the
// customer, town, service and length with a "Schedule" button (which opens the one Schedule dialog) and, when the job has one, a quiet line with the recommended day, time and person.
// There is no Schedule all (Hannah, Dec 14 2026). A plain list: nothing about who was told is kept here. A docked SidePanel: beside the week from 1280, a sheet from the bottom below. A row reports the pointer or
// focus on it through `onHover(id | null)` so the map and the calendar can light the same job, and takes `dragProps` for the calendar's drag library (nothing is installed here): the props are
// spread on the row and the row is marked `data-draggable`. Pure props, client component.
//
// With `worklist` (the design of Dec 15 2026, the Schedule prototype) the same panel is a season's worklist: search, filters and Group by pinned under the heading, the rows in groups
// (`UnscheduledWorklist.tsx`), no sort, and one line under the heading that says what the list is. The Schedule, prototype and live, passes it; without it the panel is the plain one above.

export interface UnscheduledPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  jobs: readonly UnscheduledJob[]
  defaultSort?: UnscheduledSort
  onSortChange?: (sort: UnscheduledSort) => void
  /** the row's Schedule button: the host opens the Schedule dialog for this job */
  onSchedule: (job: UnscheduledJob) => void
  /** the pointer or focus is on a row (its id) or has left it (null) */
  onHover?: (id: string | null) => void
  /** the id of the job the map or calendar is lighting, drawn as hovered */
  hoverId?: string | null
  /** props for the drag source of a row, from the calendar's drag library; the row is marked draggable when this is given */
  dragProps?: (id: string) => HTMLAttributes<HTMLElement>
  /** wraps the row's words (not its button) in the calendar's drag source, `ExternalJobDraggable`: a button cannot sit inside a drag handle */
  dragWrap?: (job: UnscheduledJob, words: ReactElement) => ReactNode
  /** the season's worklist in place of the plain sorted list: filters, groups by Preference or town, the Preference on the row */
  worklist?: WorklistOptions
  /** proposed: a press on a row's words chooses the visit (worklist only) */
  onChoose?: (job: UnscheduledJob) => void
  className?: string
}

/** What the list is, in one line under its heading (docs/plans/2026-12-26-unscheduled-research.md). */
export const UNSCHEDULED_LINE = "Visits waiting for a day."

const words = (job: UnscheduledJob) => (
  <span className="type-admin-body min-w-0 flex-1">
    <span className="block break-words font-semibold text-foreground">{`${job.customer} · ${job.town}`}</span>
    <span className="block tabular-nums text-muted-foreground">{`${job.service} · ${job.length}`}</span>
    {job.suggestion && <span data-slot="suggestion" className="type-admin-meta mt-0.5 block tabular-nums text-muted-foreground">{job.suggestion}</span>}
  </span>
)

/** The list keeps the one order, oldest first, until it is long enough to need another; a worklist shows its search, filters and Group by from the same length. */
const SORT_FROM = 6
const SORTS = [
  { value: "oldest", label: "Oldest" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name" },
] as const

export function UnscheduledPanel({ open, onOpenChange, jobs, defaultSort = "oldest", onSortChange, onSchedule, onHover, hoverId, dragProps, dragWrap, worklist, onChoose, className }: UnscheduledPanelProps) {
  const [sort, setSort] = useState<UnscheduledSort>(defaultSort)
  const w = useWorklist(jobs, worklist)
  const rows = sortJobs(jobs, sort)
  const hover = (id: string | null) => ({ onMouseEnter: () => onHover?.(id), onMouseLeave: () => onHover?.(null), onFocus: () => onHover?.(id), onBlur: () => onHover?.(null) })
  return (
    <SidePanel variant="docked" open={open} onOpenChange={onOpenChange} title={`Unscheduled (${jobs.length})`} description={worklist && !worklist.compact && jobs.length > 0 ? UNSCHEDULED_LINE : undefined} toolbar={worklist && jobs.length > SORT_FROM ? <WorklistToolbar w={w} /> : undefined} className={className}>
      <div className="flex flex-col gap-3">
        {jobs.length === 0 ? (
          <EmptyState title="Every job has a day." line="A job with no day waits here until you schedule it." className="py-8" />
        ) : worklist ? (
          <WorklistBody w={w} onChoose={onChoose} onSchedule={onSchedule} onHover={onHover} hoverId={hoverId} dragProps={dragProps} dragWrap={dragWrap} />
        ) : (
          <>
            {jobs.length > SORT_FROM && (
              <SegmentedControl
                label="Sort"
                options={SORTS}
                value={sort}
                onChange={(v) => {
                  setSort(v as UnscheduledSort)
                  onSortChange?.(v as UnscheduledSort)
                }}
              />
            )}
            <ol data-slot="unscheduled-list" className="divide-y divide-border">
              {rows.map((job) => (
                <li
                  key={job.id}
                  data-slot="unscheduled-row"
                  data-job={job.id}
                  data-draggable={dragProps ? "true" : undefined}
                  data-hover={hoverId === job.id || undefined}
                  {...dragProps?.(job.id)}
                  {...hover(job.id)}
                  className={cn("-mx-2 flex items-center gap-2 rounded-lg px-2 py-3 transition-colors duration-(--motion-fast) motion-reduce:transition-none", dragProps && "cursor-grab", hoverId === job.id && "bg-stone")}
                >
                  {dragProps && <GripVertical className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
                  {dragWrap ? dragWrap(job, words(job)) : words(job)}
                  <Button type="button" size="sm" variant="outline" className="shrink-0" aria-label={`Schedule ${job.customer}`} onClick={() => onSchedule(job)}>
                    Schedule
                  </Button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </SidePanel>
  )
}
