"use client"

import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { UnscheduledJob } from "./scheduler-panels-types"

// What a press on a waiting circle shows (proposed, docs/plans/2026-12-31-schedule-map.md): who is there, where, and each waiting visit with the Schedule button its row in Unscheduled has.
// It sits over the foot of the map, so it works the same on a phone. Every word is one the Unscheduled list already uses. Pure props, client component.

export interface MapPlaceCardProps {
  /** the jobs at the pressed place, never empty */
  jobs: readonly UnscheduledJob[]
  onSchedule: (jobId: string) => void
  onClose: () => void
  /** in the page's flow instead of over the foot of the map */
  inline?: boolean
}

export function MapPlaceCard({ jobs, onSchedule, onClose, inline }: MapPlaceCardProps) {
  const names = [...new Set(jobs.map((j) => j.customer))]
  const first = jobs[0]
  const where = first.address ?? first.street
  return (
    <section
      data-slot="map-place-card"
      aria-label={names.join(", ")}
      onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onClose())}
      className={cn("flex flex-col overflow-hidden rounded-lg border border-border bg-background", !inline && "absolute inset-x-2 bottom-12 z-20 max-h-[60%] shadow-xl sm:right-auto sm:w-80")}
    >
      <header className="flex items-start gap-2 border-b border-border py-2 pr-1 pl-3">
        <div className="type-admin-body min-w-0 flex-1">
          <p className="break-words font-semibold text-foreground">{names.join(", ")}</p>
          <p className="text-muted-foreground">{where ? `${where}, ${first.town}` : first.town}</p>
        </div>
        <Button type="button" size="icon" variant="ghost" aria-label="Close" onClick={onClose} autoFocus>
          <X aria-hidden />
        </Button>
      </header>
      <ul className="min-h-0 divide-y divide-border overflow-y-auto px-3">
        {jobs.map((job) => (
          <li key={job.id} className="flex items-center gap-2 py-2">
            <div className="type-admin-body min-w-0 flex-1">
              {names.length > 1 && <p className="font-semibold text-foreground">{job.customer}</p>}
              <p className="tabular-nums text-foreground">{`${job.service} · ${job.length}`}</p>
              {job.preference && <p className="type-admin-meta text-muted-foreground">{`Preference: ${job.preference.label}`}</p>}
              {job.suggestion && <p className="type-admin-meta tabular-nums text-foreground">{job.suggestion}</p>}
            </div>
            <Button type="button" size="sm" variant="outline" className="shrink-0" aria-label={`Schedule ${job.customer}, ${job.service}`} onClick={() => onSchedule(job.id)}>
              Schedule
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
