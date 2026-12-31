"use client"

import { PhoneFilterButton, PhoneFilterSheet } from "./PhoneList"
import { useEffect, useMemo, useState, type HTMLAttributes, type ReactElement, type ReactNode } from "react"
import { ArrowRight, ChevronRight, Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { EmptyState } from "./EmptyState"
import { FilterChip } from "./FilterChip"
import { SegmentedControl } from "./SegmentedControl"
import { TextLink } from "./TextLink"
import type { JobPreference, UnscheduledJob } from "./scheduler-panels-types"
import { NO_FILTERS, filterJobs, filterOptions, groupJobs, isFiltered, type GroupBy, type WorklistFilters, withSeasonYears, type WorklistGroup } from "./unscheduled-worklist-model"
import { COLUMNS } from "@/components/ui/grid"

// The Unscheduled list as a season's worklist (docs/plans/2026-12-15-season-scheduling-research.md; the design of Dec 15 2026). ONE implementation for the docked panel and the phone's sheet:
// `UnscheduledPanel` pins `WorklistToolbar` (search, the Service, Town and Preference filters, Group by) under its heading and scrolls `WorklistBody` (the groups and their rows) below it.
// A group's heading sticks while its rows scroll, folds, and, when the week on screen holds none of its Preference's days, offers the one way to that week. A row is the customer, the street and town, the
// service and length, the Recommended time when the host has one, and Schedule; grouped by town the Preference rides on the row as a quiet chip, since the heading no longer says it.
// The host holds nothing of this: it passes the jobs and hears which are left after filtering (so the map can show the same ones). Pure props, client state.

export interface WorklistOptions {
  /** proposed (docs/plans/2026-12-31-schedule-map.md): search and one Filter button in place of three filters and Group by */
  compact?: boolean
  /** YYYY-MM-DD: a season that opens more than a month after it starts folded */
  today: string
  /** the way to a Preference's first week, offered on its group's heading; null when the calendar already shows one of its days (or is not showing a week) */
  weekOf?: (preference: JobPreference) => { label: string; go: () => void } | null
  /** the jobs left after filtering, or null when nothing is filtered */
  onFiltered?: (ids: string[] | null) => void
  /** stories: the state the list opens in */
  defaultGroupBy?: GroupBy
  defaultFilters?: Partial<WorklistFilters>
}

const GROUPS = [
  { value: "preference", label: "Preference" },
  { value: "town", label: "Town" },
] as const

export function useWorklist(given: readonly UnscheduledJob[], options: WorklistOptions | undefined) {
  // two seasons in one list: every Preference says its year, so the same words are never two headings
  const jobs = useMemo(() => withSeasonYears(given), [given])
  const [groupBy, setGroupBy] = useState<GroupBy>(options?.defaultGroupBy ?? "preference")
  const [filters, setFilters] = useState<WorklistFilters>({ ...NO_FILTERS, ...options?.defaultFilters })
  /** the groups the person folded or opened by hand, by key; the rest follow their default */
  const [folds, setFolds] = useState<Record<string, boolean>>({})
  const today = options?.today ?? ""
  const choices = useMemo(() => filterOptions(jobs), [jobs])
  const shown = useMemo(() => filterJobs(jobs, filters), [jobs, filters])
  const groups = useMemo(() => groupJobs(shown, groupBy, today), [shown, groupBy, today])
  const filtered = isFiltered(filters)
  const onFiltered = options?.onFiltered
  const key = filtered ? shown.map((j) => j.id).join("|") : null
  useEffect(() => {
    onFiltered?.(key === null ? null : key ? key.split("|") : [])
  }, [onFiltered, key])
  // a filter is a question about every group, so a folded season opens while one is on
  const folded = (g: WorklistGroup) => folds[g.key] ?? (g.far && !filtered)
  return { groupBy, setGroupBy, filters, setFilters, choices, shown, groups, filtered, folded, toggle: (g: WorklistGroup) => setFolds((f) => ({ ...f, [g.key]: !folded(g) })), clear: () => setFilters(NO_FILTERS), total: jobs.length, weekOf: options?.weekOf, compact: options?.compact }
}
export type Worklist = ReturnType<typeof useWorklist>

export function WorklistToolbar({ w }: { w: Worklist }) {
  const set = (patch: Partial<WorklistFilters>) => w.setFilters((f) => ({ ...f, ...patch }))
  const [sheet, setSheet] = useState(false)
  if (w.compact)
    return (
      <div data-slot="worklist-toolbar" className="flex items-center gap-2">
        <Input type="search" aria-label="Search by name or street" placeholder="Search" value={w.filters.query} onChange={(e) => set({ query: e.target.value })} className="h-(--control-touch) min-w-0 flex-1 xl:h-(--control-compact)" />
        <PhoneFilterButton active={w.filters.service.length + w.filters.town.length + w.filters.preference.length} onClick={() => setSheet(true)} />
        <PhoneFilterSheet
          open={sheet}
          onOpenChange={setSheet}
          filters={[
            { id: "service", label: "Service", options: w.choices.service, value: [...w.filters.service] },
            { id: "town", label: "City", options: w.choices.town, value: [...w.filters.town] },
            { id: "preference", label: "Preference", options: w.choices.preference, value: [...w.filters.preference] },
          ]}
          onFilter={(id, value) => set({ [id]: value })}
        />
      </div>
    )
  return (
    <div data-slot="worklist-toolbar" className="flex flex-col gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" aria-label="Search by name or street" placeholder="Search by name or street" value={w.filters.query} onChange={(e) => set({ query: e.target.value })} className="h-(--control-touch) pl-9 xl:h-(--control-compact)" />
      </div>
      <div role="group" aria-label="Filters" className="flex flex-wrap gap-2 xl:flex-nowrap xl:gap-1.5">
        <FilterChip touch summary="count" label="Service" options={w.choices.service} chosen={w.filters.service} onChange={(service) => set({ service })} />
        <FilterChip touch summary="count" label="Town" options={w.choices.town} chosen={w.filters.town} onChange={(town) => set({ town })} />
        <FilterChip touch summary="count" label="Preference" options={w.choices.preference} chosen={w.filters.preference} onChange={(preference) => set({ preference })} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden className="type-admin-meta text-muted-foreground">Group by</span>
        <SegmentedControl label="Group by" compact options={GROUPS} value={w.groupBy} onChange={(v) => w.setGroupBy(v as GroupBy)} />
      </div>
    </div>
  )
}

export interface WorklistRowProps {
  /** proposed: pressing the row's words chooses the visit, so the calendar and the map can show it */
  onChoose?: (job: UnscheduledJob) => void
  onSchedule: (job: UnscheduledJob) => void
  onHover?: (id: string | null) => void
  hoverId?: string | null
  dragProps?: (id: string) => HTMLAttributes<HTMLElement>
  dragWrap?: (job: UnscheduledJob, words: ReactElement) => ReactNode
}

function Row({ job, showPreference, onChoose, onSchedule, onHover, hoverId, dragProps, dragWrap }: WorklistRowProps & { job: UnscheduledJob; showPreference: boolean }) {
  const lit = hoverId === job.id
  // where: the street with its number and the town, "480 Briggs St, Erie"; the town alone when the caller has no street (a tech off their own visit)
  const street = job.address ?? (job.street && job.street !== job.customer ? job.street : undefined)
  const words = (
    <span className="block min-w-0">
      <span className="flex flex-wrap items-center gap-x-2">
        <span className="type-admin-label min-w-0 break-words font-semibold text-foreground">{job.customer}</span>
        {showPreference && job.preference && (
          <Badge variant="secondary" data-slot="preference-chip" className="whitespace-nowrap px-2 py-0 font-normal text-muted-foreground">
            <span className="sr-only">Preference: </span>
            {job.preference.label}
          </Badge>
        )}
      </span>
      <span data-slot="row-where" className="type-admin-meta block break-words text-muted-foreground">{street ? `${street}, ${job.town}` : job.town}</span>
      <span className="type-admin-meta block tabular-nums text-muted-foreground">{`${job.service} · ${job.length}`}</span>
    </span>
  )
  // A press on the words chooses the visit. Where the words are also what the row is dragged by, the drag source is already the control the keyboard reaches (and Schedule beside it does the same job
  // for the keyboard), so only the press is added; anywhere else the words are a button of their own.
  const choose = !onChoose ? (
    words
  ) : dragWrap ? (
    <div data-slot="row-choose" onClick={() => onChoose(job)} className="min-w-0">
      {words}
    </div>
  ) : (
    <div role="button" tabIndex={0} data-slot="row-choose" aria-pressed={lit} onClick={() => onChoose(job)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onChoose(job))} className="min-h-(--control-touch) min-w-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {words}
    </div>
  )
  return (
    <li
      data-slot="unscheduled-row"
      data-job={job.id}
      data-draggable={dragProps || dragWrap ? "true" : undefined}
      data-hover={lit || undefined}
      {...dragProps?.(job.id)}
      onMouseEnter={() => onHover?.(job.id)}
      // a row being dragged to the calendar stays lit, so the days its customer asked for stay marked until it is dropped
      onMouseLeave={(e) => e.buttons !== 1 && onHover?.(null)}
      onFocus={() => onHover?.(job.id)}
      onBlur={() => onHover?.(null)}
      className={cn("grid items-start gap-x-2 px-4 py-2.5 max-xl:px-6 transition-colors duration-(--motion-fast) hover:bg-row-hover motion-reduce:transition-none", lit && "bg-stone hover:bg-stone", COLUMNS["value-end"])}
    >
      {dragWrap ? dragWrap(job, choose) : choose}
      <Button type="button" size="sm" variant="outline" className="max-xl:h-(--control-touch)" aria-label={`Schedule ${job.customer}`} onClick={() => onSchedule(job)}>
        Schedule
      </Button>
      {job.suggestion && <span data-slot="suggestion" className="type-admin-meta col-span-2 mt-0.5 block tabular-nums text-muted-foreground">{job.suggestion}</span>}
    </li>
  )
}

export function WorklistBody({ w, ...row }: WorklistRowProps & { w: Worklist }) {
  if (w.shown.length === 0)
    return (
      <div role="status">
        <EmptyState title="No visits match." className="py-8" action={<Button variant="outline" onClick={w.clear}>Clear filters</Button>} />
      </div>
    )
  // one group that says nothing (a short list of one-off jobs) is a plain list
  const plain = w.groups.length === 1 && !w.groups[0]!.preference && w.groupBy === "preference"
  return (
    <div data-slot="worklist" className="-my-3 flex flex-col max-xl:-my-4">
      {w.filtered && (
        <div data-slot="worklist-count" className="flex items-center justify-between gap-3 py-1">
          <p role="status" className="type-admin-meta tabular-nums text-muted-foreground">{`${w.shown.length} of ${w.total}`}</p>
          <Button type="button" variant="ghost" className="-mr-2 h-(--control-compact) px-3 text-primary-dark" onClick={w.clear}>Clear filters</Button>
        </div>
      )}
      {w.groups.map((g) => {
        const folded = !plain && w.folded(g)
        const jump = g.preference && w.weekOf ? w.weekOf(g.preference) : null
        return (
          <section key={g.key} data-slot="worklist-group" aria-label={g.label} className="-mx-4 border-t border-border first:border-t-0 max-xl:-mx-6">
            {!plain && (
              <div data-slot="worklist-group-head" className="sticky -top-3 z-10 flex items-center gap-2 border-b border-border bg-cream pl-2 pr-4 max-xl:-top-4 max-xl:pl-4 max-xl:pr-6">
                <button type="button" aria-expanded={!folded} onClick={() => w.toggle(g)} className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-xl:min-h-(--control-touch)">
                  <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-(--motion-fast) motion-reduce:transition-none", !folded && "rotate-90")} />
                  <span className="type-admin-label font-semibold text-navy">{g.label}</span>
                  <span aria-hidden className="type-admin-meta text-muted-foreground">·</span>
                  <span className="type-admin-meta tabular-nums text-muted-foreground">
                    {g.jobs.length}
                    <span className="sr-only">{g.jobs.length === 1 ? " visit" : " visits"}</span>
                  </span>
                </button>
                {jump && (
                  <TextLink touch="inline" underline="hover" onClick={jump.go} className="type-admin-meta inline-flex shrink-0 items-center gap-1 py-2 max-xl:py-3">
                    {jump.label}
                    <ArrowRight aria-hidden className="size-3.5" />
                  </TextLink>
                )}
              </div>
            )}
            {!folded && (
              <ol data-slot="unscheduled-list" className="divide-y divide-border">
                {g.jobs.map((job) => <Row key={job.id} job={job} showPreference={w.groupBy === "town"} {...row} />)}
              </ol>
            )}
          </section>
        )
      })}
      <div aria-hidden className="h-6 shrink-0" />
      <div aria-hidden data-slot="worklist-fade" className="pointer-events-none sticky -bottom-3 -mx-4 -mt-6 h-6 shrink-0 bg-linear-to-t from-background to-transparent max-xl:-bottom-4 max-xl:-mx-6" />
    </div>
  )
}
