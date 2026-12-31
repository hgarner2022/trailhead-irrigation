"use client"

import { useState } from "react"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Stack } from "@/components/ui/grid"
import { SidePanel } from "@/components/blocks/SidePanel"
import { TimeGridDndProvider } from "@/components/blocks/TimeGrid"
import { DayMap } from "@/components/blocks/DayMap"
import { MapPlaceCard } from "@/components/blocks/MapPlaceCard"
import { UnscheduledPanel } from "@/components/blocks/UnscheduledPanel"
import type { UnscheduledJob } from "@/components/blocks/scheduler-panels-types"
import { shortDay } from "@/lib/admin/format"
import { cn } from "@/lib/utils"
import { ScheduleOverlays } from "./ScheduleOverlays"
import { ScheduleProtoCalendar } from "./ScheduleProtoCalendar"
import { ScheduleProtoDialogs } from "./ScheduleProtoDialogs"
import { ScheduleProtoHeader } from "./ScheduleProtoHeader"
import { GRID_HEIGHT, SchedulePeek } from "./ScheduleProtoPanels"
import { visitsOf } from "./schedule-prototype-view"
import { seasonWorld } from "./schedule-season-world"
import { useScheduleProto } from "./use-schedule-prototype"

// PROPOSED, for review (docs/plans/2026-12-31-schedule-map.md). The Unscheduled list beside ONE big view, the calendar or the map (the header's Map button swaps them; the owner, Dec 31: both at once is too much).
// Press an Unscheduled visit: its Recommended time shows as a dotted block on that day's calendar, and its house on that day's map. Both carry over when the view is swapped. Nothing is placed until Schedule.
// Sample world, nothing saved or sent. Not on any route.

const clock = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** How far ahead the map shows Unscheduled visits until the list is filtered (the owner, Dec 31: "We only really need to schedule 2 weeks out too"). */
const AHEAD_DAYS = 14

export function ScheduleMapFlow({ choose, open, map: onMap = false }: { /** the customer chosen when the screen opens */ choose?: string; /** a Scheduled visit's card open when the screen opens */ open?: string; /** open on the map instead of the calendar */ map?: boolean }) {
  const [world] = useState(seasonWorld)
  const p = useScheduleProto({ world, view: "day", panels: { unscheduled: true, map: onMap }, selectedId: open, toastSeconds: 0 })
  const [left, setLeft] = useState<string[] | null>(null)
  const [chosenId, setChosen] = useState<string | null>(() => world.unscheduled.find((j) => j.customer === choose)?.id ?? null)
  const chosen = p.jobs.find((j) => j.id === chosenId)
  const pick = chosen?.pick
  const personId = p.people.find((x) => x.name === pick?.personName)?.id
  // the day follows the choice: the chosen visit's Recommended day
  const [followed, setFollowed] = useState<string | null>(null)
  if (chosenId && pick && followed !== chosenId) {
    setFollowed(chosenId)
    p.setDay(pick.day)
  }
  // the Recommended time drawn where it would sit: a dotted block that is not in the schedule
  const ghost = chosen && pick && personId ? { id: chosen.id, day: pick.day, personId, start: clock(pick.start), minutes: clock(pick.end) - clock(pick.start), title: chosen.address ?? chosen.street ?? chosen.customer, name: chosen.customer.split(" ")[0]!, kind: "other" as const, town: chosen.town, service: chosen.service, planned: { day: pick.day, personId, start: clock(pick.start) }, locked: true } : null
  const visits = ghost ? [...p.state.visits, ghost] : p.state.visits
  // the map's solid pins are Scheduled visits only; the chosen one stays dashed, because it is still Unscheduled, and the other waiting houses step aside
  const shown = visitsOf(p.state.visits, p.state.meta, p.day)
  const soon = (j: UnscheduledJob) => !j.preference || (Date.parse(j.preference.from) - Date.parse(p.today)) / 86_400_000 <= AHEAD_DAYS
  const waiting = (chosen ? [chosen] : p.state.unscheduled.filter((j) => (left ? left.includes(j.id) : soon(j)))).filter((j) => typeof j.lat === "number").map((j) => ({ id: j.id, lat: j.lat!, lng: j.lng!, name: j.customer }))
  const schedule = (id: string) => p.setDialog({ kind: "schedule", id, job: true, pickId: p.jobs.find((j) => j.id === id)?.pickId })
  const onPin = (id?: string) => (id && p.state.unscheduled.some((j) => j.id === id) ? setChosen(id) : p.setSelectedId(id))

  const card = (inline: boolean) => chosen && <MapPlaceCard inline={inline} jobs={[chosen as UnscheduledJob]} onSchedule={schedule} onClose={() => setChosen(null)} />
  const map = (className: string) => (
    <DayMap stops={shown} people={[...p.people]} hollow={waiting} onPlacePress={(ids) => setChosen(ids[0]!)} hoverId={chosen?.id ?? p.hoverId ?? undefined} onHover={(id) => p.setHoverId(id ?? null)} selectedId={p.selectedId} onSelect={onPin} className={className} />
  )
  const key = (
    <p data-slot="map-key" className="type-admin-meta flex flex-wrap items-center gap-x-4 text-muted-foreground">
      <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full bg-primary" />{`Scheduled ${shortDay(p.day)}`}</span>
      <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-full border-2 border-dashed border-navy" />{left || chosen ? "Unscheduled" : "Unscheduled, next 2 weeks"}</span>
    </p>
  )
  const list = (className: string) => (
    <UnscheduledPanel className={className} open={p.panels.unscheduled} onOpenChange={(o) => p.setPanel("unscheduled", o)} jobs={p.jobs} hoverId={chosenId ?? p.hoverId} onHover={p.setHoverId} onChoose={(j) => setChosen(j.id)} onSchedule={(j) => schedule(j.id)} worklist={{ today: p.today, compact: true, onFiltered: setLeft }} />
  )

  const calendar = <ScheduleProtoCalendar p={{ ...p, state: { ...p.state, visits } }} />

  return (
    <TooltipProvider>
      <TimeGridDndProvider>
        <Stack gap="md" data-slot="schedule-map-flow">
          <ScheduleProtoHeader p={p} />
          {p.wide ? (
            <div className="flex items-start gap-4">
              <div data-slot="schedule-stage" className={cn("relative flex min-w-0 flex-1 flex-col gap-2", p.panels.map && cn("overflow-hidden", GRID_HEIGHT))}>
                {p.panels.map ? (
                  <>
                    {key}
                    <div className="relative flex min-h-0 flex-1 flex-col">
                      {map("h-auto min-h-72 flex-1 lg:h-auto")}
                      {card(false)}
                    </div>
                  </>
                ) : (
                  calendar
                )}
                <SchedulePeek p={p} />
              </div>
              {p.panels.unscheduled && <div className={cn("flex w-80 shrink-0 flex-col overflow-hidden rounded-lg border border-border bg-background", GRID_HEIGHT)}>{list("h-full w-full border-l-0")}</div>}
            </div>
          ) : (
            <>
              {p.panels.map ? (
                <>
                  {key}
                  {map("h-64 lg:h-64")}
                </>
              ) : (
                calendar
              )}
              <SchedulePeek p={p} />
              {!chosen && list("")}
              <SidePanel variant="docked" open={Boolean(chosen)} onOpenChange={(o) => !o && setChosen(null)} title={pick ? shortDay(pick.day) : shortDay(p.day)} className="w-full">
                <Stack gap="md">
                  {key}
                  {map("h-64 lg:h-64")}
                  {card(true)}
                </Stack>
              </SidePanel>
            </>
          )}
          <ScheduleProtoDialogs p={p} />
          <ScheduleOverlays store={p.store} people={p.people} toastSeconds={p.toastSeconds} />
        </Stack>
      </TimeGridDndProvider>
    </TooltipProvider>
  )
}
