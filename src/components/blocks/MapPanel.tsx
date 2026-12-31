"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import type { Person, Visit } from "@/lib/admin/types"
import { DayMap } from "./DayMap"
import { MapPlaceCard } from "./MapPlaceCard"
import { hoursWords } from "@/lib/admin/day-fill"
import { PeopleMenu } from "./PeopleMenu"
import { SidePanel } from "./SidePanel"
import { EmptyState } from "./EmptyState"
import type { UnscheduledJob } from "./scheduler-panels-types"

// The map beside the week (docs/plans/2026-11-25-scheduler-design.md, 7.6): the existing DayMap in a docked SidePanel, with the People control to show or hide a person's stops (the pin and
// the route keep that person's colour) and, when `unscheduled` is passed, a chip for the jobs with no day, drawn as hollow pins. `hoverId` lights one pin from outside (a row of the
// Unscheduled panel, a block on the week) and `onHover` reports a pin under the pointer back, so the three stay in step. Docked from 1280, a sheet from the bottom below. The map itself loads
// MapLibre on the client and shows DayMap's own fallback where there is no WebGL. Pure props, client component.

export interface MapPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** the chosen day's stops, everyone's */
  stops: Visit[]
  people: Person[]
  /** jobs with no day; pass it to show the hollow pins and their chip */
  unscheduled?: readonly UnscheduledJob[]
  /** proposed (docs/plans/2026-12-31-schedule-map.md): pass it and waiting jobs are named circles that open a card; its Schedule calls this with the job's id */
  onSchedule?: (jobId: string) => void
  /** the pressed circles, held by the caller (the Schedule: a row pressed in the list is pressed here too) */
  pressed?: readonly string[]
  onPressedChange?: (ids: readonly string[]) => void
  /** the flow's key line in place of the chips: what the solid pins and the dashed circles are */
  keyWords?: { scheduled: string; unscheduled: string }
  /** a place the office is looking at but has not booked (Find a time's chosen row), drawn as one more hollow pin whatever the chips say */
  ghost?: { id: string; lat: number; lng: number; name: string } | null
  /** the day the map shows, "Tue, Nov 24": the panel is titled with it */
  day?: string
  /** the days of the week, to choose which one the map shows (Week view); a day view passes none */
  days?: { day: string; label: string }[]
  dayValue?: string
  onDayChange?: (day: string) => void
  hoverId?: string | null
  onHover?: (id: string | null) => void
  selectedId?: string
  onSelect?: (id: string | undefined) => void
  /** each person's driving for the day shown, one line each at the bottom: "Ryan 1 h 12 min driving" */
  driving?: readonly { id: string; name: string; minutes: number }[]
  /** the People control for the map's own set of people: the Schedule draws its one People control in the toolbar instead, so it passes false */
  peopleMenu?: boolean
  /** the map in the calendar's place (the Schedule from 1280, Dec 26 2026): the map fills the panel's height in place of its fixed box */
  large?: boolean
  className?: string
}

const CHIP = "type-admin-label inline-flex min-h-(--control-touch) cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 transition-colors duration-(--motion-fast) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none xl:min-h-9"

export function MapPanel({ open, onOpenChange, stops, people, unscheduled, ghost, day, days, dayValue, onDayChange, onSchedule, hoverId, onHover, selectedId, onSelect, driving, peopleMenu = true, large, pressed: held, onPressedChange, keyWords, className }: MapPanelProps) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set())
  const [showUnscheduled, setShowUnscheduled] = useState(true)
  const [own, setOwn] = useState<readonly string[]>([])
  const pressed = held ?? own
  const setPressed = onPressedChange ?? setOwn
  const atPlace = onSchedule && showUnscheduled ? (unscheduled ?? []).filter((u) => pressed.includes(u.id)) : []
  const toggle = (id: string) => setHidden((h) => (h.has(id) ? new Set([...h].filter((x) => x !== id)) : people.length - h.size > 1 ? new Set([...h, id]) : h))
  const shown = stops.filter((s) => !hidden.has(s.personId ?? ""))
  const jobPins = unscheduled && showUnscheduled ? unscheduled.filter((u) => typeof u.lat === "number" && typeof u.lng === "number").map((u) => ({ id: u.id, lat: u.lat!, lng: u.lng!, name: u.customer })) : []
  const hollow = ghost ? [...jobPins, ghost] : jobPins
  const empty = shown.every((s) => typeof s.lat !== "number") && hollow.length === 0
  const map = (
    <div data-slot="map-body" data-large={large || undefined} className={cn("flex flex-col gap-3", large && "h-full")}>
      {days && days.length > 0 && (
        <div role="group" aria-label="Day on the map" data-slot="map-days" className={cn("-mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5 xl:overflow-visible", large && "xl:max-w-xl")}>
          {days.map((d) => (
            <button key={d.day} type="button" aria-pressed={d.day === dayValue} onClick={() => onDayChange?.(d.day)} className={cn(CHIP, "shrink-0 px-3 tabular-nums xl:min-w-0 xl:flex-1 xl:px-1", d.day === dayValue ? "border-navy bg-navy text-white" : "border-border bg-background text-navy hover:border-navy/40")}>
              {d.label}
            </button>
          ))}
        </div>
      )}
      {keyWords ? (
        <p data-slot="map-key" className="type-admin-meta flex flex-wrap items-center gap-x-4 text-muted-foreground">
          {/* a day with no visits says so here, in the key, with no dot to look for */}
          {shown.length > 0 ? (
            <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full bg-primary" />{keyWords.scheduled}</span>
          ) : (
            <span data-slot="map-no-visits">{`${keyWords.scheduled}: No visits yet.`}</span>
          )}
          <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full border-2 border-dashed border-navy" />{keyWords.unscheduled}</span>
        </p>
      ) : (
      <div role="group" aria-label="Show on the map" data-slot="map-chips" className="flex flex-wrap gap-2">
        {peopleMenu && <PeopleMenu people={people} hidden={[...hidden]} onToggle={toggle} />}
        {unscheduled && (
          <button type="button" aria-pressed={showUnscheduled} onClick={() => setShowUnscheduled((v) => !v)} className={cn(CHIP, showUnscheduled ? "border-navy bg-navy/5 text-navy" : "border-border bg-background text-muted-foreground")}>
            <span aria-hidden className="size-3 rounded-full border-2 border-dashed border-navy bg-background" />
            Unscheduled
          </button>
        )}
      </div>
      )}
      <div className={cn("relative", large && "flex min-h-72 flex-1 flex-col")}>
        <DayMap
          stops={shown}
          people={people}
          hollow={hollow}
          onPlacePress={onSchedule ? (ids) => setPressed(ids) : undefined}
          hoverId={hoverId ?? undefined}
          focusId={atPlace[0]?.id}
          onHover={(id) => onHover?.(id ?? null)}
          selectedId={selectedId}
          onSelect={(id) => (id && unscheduled?.some((u) => u.id === id) ? onSelect?.(id) : (setPressed([]), onSelect?.(id)))}
          className={large ? "h-auto min-h-72 flex-1 lg:h-auto" : "h-[60dvh] min-h-72 lg:h-80"}
        />
        {atPlace.length > 0 && <MapPlaceCard jobs={atPlace} onSchedule={(id) => (setPressed([]), onSchedule?.(id))} onClose={() => setPressed([])} />}
      </div>
      {driving && driving.some((d) => d.minutes > 0) && (
        <ul data-slot="map-driving" aria-label="Driving" className="type-admin-body space-y-0.5 tabular-nums text-muted-foreground">
          {driving.filter((d) => d.minutes > 0).map((d) => <li key={d.id}>{`${d.name} ${hoursWords(d.minutes)} driving`}</li>)}
        </ul>
      )}
      {empty && !keyWords && (
        <div role="status">
          <EmptyState size="sm" title="No visits yet." />
        </div>
      )}
    </div>
  )
  // in the calendar's place the map has no title or close of its own: the header's Map button is the one switch
  if (keyWords && large) return open ? <div className="flex min-h-0 flex-1 flex-col p-3">{map}</div> : null
  return (
    <SidePanel variant="docked" open={open} onOpenChange={onOpenChange} title={day ? `Map, ${day}` : "Map"} className={className}>
      {map}
    </SidePanel>
  )
}
