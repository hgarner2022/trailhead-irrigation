"use client"

import { useCallback, useLayoutEffect, useMemo, useState } from "react"
import { conflictMap } from "@/components/blocks/time-grid-model"
import { ExternalJobDraggable } from "@/components/blocks/ExternalJobDraggable"
import { MapPanel } from "@/components/blocks/MapPanel"
import { UnscheduledPanel } from "@/components/blocks/UnscheduledPanel"
import { PeekAnchor } from "@/components/blocks/PeekAnchor"
import { VisitPeek } from "@/components/blocks/VisitPeek"
import { hoursWords } from "@/lib/admin/day-fill"
import { visitWhen } from "./schedule-prototype-model"
import { dayLabel } from "@/lib/admin/calendar"
import { shortDate } from "@/lib/admin/format"
import { firstNameOf } from "@/lib/admin/people"
import { personDay } from "./schedule-engine"
import { mapDayOf, mapDayWords, mondayOf, visitsOf, weekDaysShown } from "./schedule-prototype-view"
import { daysInPreference } from "@/components/blocks/unscheduled-worklist-model"
import type { JobPreference } from "@/components/blocks/scheduler-panels-types"
import type { Proto } from "./use-schedule-prototype"

// Beside and over the calendar (docs/plans/2026-11-25-scheduler-design.md, 7.6). `SchedulePeek` is the peek of the visit just clicked: from 768 a light card that floats over the calendar's own
// stage, at the edge away from the visit, so the calendar never moves or narrows when it opens; another visit swaps its words in place (the card stays mounted, so it does not enter again). Below
// 768 it is the full-height sheet. `ScheduleProtoPanels` is Unscheduled and Map: from 1280 one column beside the calendar, sharing its height (the calendar keeps its column widths and scrolls
// sideways inside itself); on a phone each is a sheet from the bottom, one at a time. A row's Schedule opens the one Schedule dialog on its suggested time. Hovering a row, a block or a pin
// lights the same visit in both: they read one `hoverId`.

const GRID_HEIGHT = "h-[max(40rem,min(48rem,calc(100dvh-11rem)))]"
// below 1280 the same classes land on the bottom sheet: it keeps its own height for a short list and stops at 85% of the screen for a long one, where its body scrolls
const ASIDE = "h-auto min-h-0 w-full flex-1 basis-0 overflow-hidden border-l-0 border-t first:border-t-0 max-xl:max-h-[85dvh]"
const FLOAT = "cal-enter absolute top-3 right-3 z-30 h-auto max-h-[calc(100%-1.5rem)] w-[360px] overflow-hidden rounded-lg border border-border shadow-xl"
const ANCHORED = "cal-enter relative h-auto min-h-0 w-full flex-1 overflow-hidden rounded-lg border border-border"

const STAGE = '[data-slot="schedule-stage"]'
/** The block (or Any time chip) of a visit on the clock, wherever it is drawn now. */
const findBlock = (id: string) => document.querySelector<HTMLElement>(`${STAGE} :is([data-slot="time-block"],[data-slot="time-chip"])[data-id="${CSS.escape(id)}"]`)
const gridOf = () => document.querySelector<HTMLElement>(`${STAGE} [data-slot="time-grid"]`)

export function SchedulePeek({ p }: { p: Proto }) {
  const { state, peekFloats } = p
  const visit = p.selectedId ? state.visits.find((b) => b.id === p.selectedId) : undefined
  const id = visit?.id
  // From 768 the card opens beside the block that was clicked (PeekAnchor); a visit with no block on a clock (the Month, the List, a map pin) keeps the old fixed card at the stage's edge.
  // `mode` is read once the block is in the page, before it paints, so the card never draws in the wrong place first.
  const [mode, setMode] = useState<"pending" | "anchored" | "float">("pending")
  useLayoutEffect(() => {
    if (!peekFloats || !id) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- measuring the page: the block exists only after commit, and the layout effect runs before paint
    setMode(findBlock(id) ? "anchored" : "float")
  }, [id, peekFloats, p.view])
  if (!visit) return null
  const names = (personId: string) => firstNameOf(p.people.find((x) => x.id === personId)?.name) ?? "They"
  const closePeek = () => {
    const was = p.selectedId
    p.closePeek()
    // focus goes back to the block that opened it
    if (was) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-id="${CSS.escape(was)}"] [data-slot="time-block-button"]`)?.focus())
  }
  const peek = (className?: string) => (
    <VisitPeek
      customer={state.meta[visit.id]?.customer ?? visit.name}
      service={visit.service}
      when={visitWhen(visit)}
      length={hoursWords(visit.minutes)}
      who={p.people.find((x) => x.id === visit.personId)?.name ?? "No one yet"}
      address={`${state.meta[visit.id]?.address ?? visit.title}, ${visit.town}`}
      job={`${visit.service} at ${visit.title}`}
      done={visit.done}
      waiting={visit.waiting}
      canMarkDone={visit.day <= p.today && !visit.done}
      conflict={conflictMap(state.visits.filter((b) => b.start !== null && b.day === visit.day), state.timeOff, names).get(visit.id)}
      className={className}
      onEdit={p.live?.readOnly ? undefined : () => p.setDialog({ kind: "schedule", id: visit.id, job: false })}
      onMarkDone={() => p.markDone(visit.id)}
      onOpenJob={() => p.openJob(visit.id)}
      onClose={closePeek}
    />
  )
  if (!peekFloats) return peek()
  if (mode === "pending") return null
  if (mode === "anchored")
    return (
      <PeekAnchor anchorId={visit.id} find={findBlock} boundary={gridOf()} onClose={closePeek}>
        {peek(ANCHORED)}
      </PeekAnchor>
    )
  return peek(FLOAT)
}

export function ScheduleProtoPanels({ p }: { p: Proto }) {
  const { state, wide } = p
  const unscheduledOpen = p.panels.unscheduled
  const mapOpen = p.panels.map
  const hover = p.hoverId
  const weekDays = p.view === "week" ? weekDaysShown(mondayOf(p.day), p.shown, state.visits) : []
  // the Unscheduled worklist (the prototype; the live page keeps the plain list): the rows left after its filters are the pins the map shows
  const [left, setLeft] = useState<string[] | null>(null)
  const onFiltered = useCallback((ids: string[] | null) => setLeft(ids), [])
  const pins = useMemo(() => (left ? state.unscheduled.filter((j) => left.includes(j.id)) : state.unscheduled), [left, state.unscheduled])
  const { setDay, setPanel, today, worklistInit } = p
  const onScreen = (p.view === "week" ? weekDays : p.view === "day" ? [p.day] : []).join("|")
  const byWeek = p.view === "week"
  // A Preference with no day on screen offers the way to its first days, in the toolbar's own words ("Go to Apr 12": the Monday of its first week; on the Day view its first day). Below 1280 the list is a
  // sheet over the calendar, so it steps aside to show where the person asked to go.
  const weekOf = useCallback(
    (pref: JobPreference) => (!onScreen || daysInPreference(onScreen.split("|"), pref).length ? null : { label: `Go to ${shortDate(byWeek ? mondayOf(pref.from) : pref.from)}`, go: () => (setDay(pref.from), wide || setPanel("unscheduled", false)) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setPanel is made on every render and reads nothing that changes what it does here
    [onScreen, byWeek, setDay, wide],
  )
  const worklist = useMemo(() => ({ today, weekOf, onFiltered, defaultGroupBy: worklistInit?.groupBy, defaultFilters: worklistInit?.filters }), [today, weekOf, onFiltered, worklistInit])
  const mapDay = p.view === "week" && p.mapPick && weekDays.includes(p.mapPick) ? p.mapPick : mapDayOf(p.view, p.day, p.today)
  const content = (
    <>
      <UnscheduledPanel
        // with the map open too, the worklist keeps the larger share of the column: its controls are pinned, so half would leave room for one row
        className={p.live || !mapOpen ? ASIDE : `${ASIDE} xl:flex-[3]`}
        open={unscheduledOpen}
        onOpenChange={(o) => p.setPanel("unscheduled", o)}
        jobs={p.jobs}
        hoverId={hover}
        onHover={p.setHoverId}
        onSchedule={(job) => p.setDialog({ kind: "schedule", id: job.id, job: true, pickId: p.jobs.find((j) => j.id === job.id)?.pickId })}
        dragWrap={
          wide
            ? (job, words) => (
                <ExternalJobDraggable id={job.id} minutes={state.unscheduled.find((j) => j.id === job.id)?.minutes} label={job.customer} className="min-w-0 flex-1">
                  {words}
                </ExternalJobDraggable>
              )
            : undefined
        }
        worklist={p.live ? undefined : worklist}
        // No Schedule all (Hannah, Dec 14 2026): the live Schedule never had it, and the prototype draws it only for the two older stories that still show its preview
        onScheduleAll={!p.live && p.legacyScheduleAll ? () => p.setDialog({ kind: "schedule-all" }) : undefined}
      />
      <MapPanel
        className={p.live || !unscheduledOpen ? ASIDE : `${ASIDE} xl:flex-[2]`}
        open={mapOpen}
        onOpenChange={(o) => p.setPanel("map", o)}
        stops={visitsOf(state.visits, state.meta, mapDay).filter((v) => p.shown.some((x) => x.id === v.personId))}
        peopleMenu={false}
        people={[...p.people]}
        unscheduled={unscheduledOpen || !wide ? pins : undefined}
        day={mapDayWords(mapDay)}
        days={weekDays.map((d) => ({ day: d, label: dayLabel(d) }))}
        dayValue={mapDay}
        onDayChange={p.setMapPick}
        driving={p.shown.map((x) => ({ id: x.id, name: firstNameOf(x.name) ?? x.name, minutes: personDay({ people: p.people, visits: state.visits, meta: state.meta, timeOff: state.timeOff }, x, mapDay).driving }))}
        hoverId={hover}
        onHover={p.setHoverId}
        selectedId={p.selectedId}
        onSelect={p.setSelectedId}
      />
    </>
  )
  if (!wide) return content
  if (!unscheduledOpen && !mapOpen) return null
  return (
    <div data-slot="schedule-panels" className={`cal-enter flex w-[328px] shrink-0 flex-col overflow-hidden rounded-lg border border-border bg-background ${GRID_HEIGHT}`}>
      {content}
    </div>
  )
}
