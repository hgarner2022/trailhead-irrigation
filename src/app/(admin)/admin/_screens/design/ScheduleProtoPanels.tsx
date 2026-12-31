"use client"

import { useCallback, useLayoutEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { conflictMap } from "@/components/blocks/time-grid-model"
import { ExternalJobDraggable } from "@/components/blocks/ExternalJobDraggable"
import { MapPanel } from "@/components/blocks/MapPanel"
import { UnscheduledPanel } from "@/components/blocks/UnscheduledPanel"
import { PeekAnchor } from "@/components/blocks/PeekAnchor"
import { VisitPeek } from "@/components/blocks/VisitPeek"
import { hoursWords } from "@/lib/admin/day-fill"
import { visitWhen } from "./schedule-prototype-model"
import { shortDate, shortDay } from "@/lib/admin/format"
import { firstNameOf } from "@/lib/admin/people"
import { personDay } from "./schedule-engine"
import { mapDayOf, mapDayWords, mondayOf, preferenceWeek, visitsOf, weekDaysShown } from "./schedule-prototype-view"
import { daysInPreference } from "@/components/blocks/unscheduled-worklist-model"
import type { JobPreference } from "@/components/blocks/scheduler-panels-types"
import type { ChosenJob } from "./use-chosen-job"
import type { Proto } from "./use-schedule-prototype"

// Beside and over the calendar (docs/plans/2026-11-25-scheduler-design.md, 7.6). `SchedulePeek` is the peek of the visit just clicked: from 768 a light card that floats over the calendar's own
// stage, at the edge away from the visit, so the calendar never moves or narrows when it opens; another visit swaps its words in place (the card stays mounted, so it does not enter again). Below
// 768 it is the full-height sheet. `ScheduleProtoPanels` is Unscheduled and Map: from 1280 Unscheduled is a column beside the calendar, sharing its height (the calendar keeps its column widths and
// scrolls sideways inside itself), and Map stands in the calendar's place at the calendar's size (Dec 26 2026: a map sharing the list's column was too small to use); on a phone each is a sheet from the bottom, one at a time. A row's Schedule opens the one Schedule dialog on its suggested time. Hovering a row, a block or a pin
// lights the same visit in both: they read one `hoverId`.

/** how far ahead the map shows Unscheduled visits until the list is filtered (the owner, Dec 31: "We only really need to schedule 2 weeks out too") */
const AHEAD_DAYS = 14

export const GRID_HEIGHT = "h-[max(40rem,min(48rem,calc(100dvh-11rem)))]"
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
  }, [id, peekFloats, p.view, p.mapLarge])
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
      more={p.live?.peekMore?.(visit.id)}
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

export function ScheduleProtoPanels({ p, mapHost, chosen }: { p: Proto; /** the stage's place for the map when it stands in for the calendar (`p.mapLarge`) */ mapHost?: HTMLElement | null; chosen: ChosenJob }) {
  const { state, wide } = p
  const unscheduledOpen = p.panels.unscheduled
  const mapOpen = p.panels.map
  const hover = p.hoverId
  const weekDays = p.view === "week" ? weekDaysShown(mondayOf(p.day), p.shown, state.visits) : []
  // the Unscheduled worklist: the rows left after its filters are the pins the map shows
  const [left, setLeft] = useState<string[] | null>(null)
  const onFiltered = useCallback((ids: string[] | null) => setLeft(ids), [])
  const { setDay, today, worklistInit, mapLarge } = p
  const onScreen = (p.view === "week" ? weekDays : p.view === "day" ? [p.day] : []).join("|")
  const byWeek = p.view === "week"
  // A Preference with no day on screen offers the way to its first days in the calendar's own title words, "Week of May 3" (on the Day view its first day, "Sat, May 1"): what the calendar reads once it
  // is pressed. Only beside a calendar: below 1280 the list is a sheet over it, and with the map in the calendar's place there is no week to show, so there is no link and Schedule is the action.
  const shownPeople = p.shown
  const blocks = state.visits
  // The compiler cannot prove the days on screen are not changed later (they come from the world's own lists), so this callback keeps its hand-written memo, as it did before Dec 26 2026.
  /* eslint-disable react-hooks/preserve-manual-memoization */
  const weekOf = useCallback(
    (pref: JobPreference) => {
      if (!wide || mapLarge || !onScreen || daysInPreference(onScreen.split("|"), pref).length) return null
      // the week that really shows one of its days: never the week before a Preference that starts on a weekend nobody works
      const to = byWeek ? preferenceWeek(pref, shownPeople, blocks) : { week: pref.from, day: pref.from }
      return { label: byWeek ? `Week of ${shortDate(to.week)}` : shortDay(to.day), go: () => setDay(to.day) }
    },
    [onScreen, byWeek, setDay, wide, mapLarge, shownPeople, blocks],
  )
  /* eslint-enable react-hooks/preserve-manual-memoization */
  const worklist = useMemo(() => ({ today, weekOf, onFiltered, compact: true, defaultGroupBy: worklistInit?.groupBy, defaultFilters: worklistInit?.filters }), [today, weekOf, onFiltered, worklistInit])
  const mapDay = mapDayOf(p.view, p.day, p.today)
  // the map's circles: the pressed visit alone, else the rows left after the list's filters, else what is coming in the next two weeks
  const pins = chosen.one ? [chosen.one] : state.unscheduled.filter((j) => (left ? left.includes(j.id) : !j.preference || (Date.parse(j.preference.from) - Date.parse(today)) / 86_400_000 <= AHEAD_DAYS))
  const { setDialog, jobs } = p
  const scheduleJob = (id: string) => setDialog({ kind: "schedule", id, job: true, pickId: jobs.find((j) => j.id === id)?.pickId })
  const list = (
    <UnscheduledPanel
      className={ASIDE}
      open={unscheduledOpen}
      onOpenChange={(o) => p.setPanel("unscheduled", o)}
      jobs={jobs}
      hoverId={chosen.one?.id ?? hover}
      onHover={p.setHoverId}
      onSchedule={(job) => scheduleJob(job.id)}
      onChoose={(job) => chosen.choose([job.id])}
      dragWrap={
        wide && !mapLarge
          ? (job, words) => (
              <ExternalJobDraggable id={job.id} minutes={state.unscheduled.find((j) => j.id === job.id)?.minutes} label={job.customer} className="min-w-0 flex-1">
                {words}
              </ExternalJobDraggable>
            )
          : undefined
      }
      worklist={worklist}
    />
  )
  const map = (
    <MapPanel
      className={ASIDE}
      large={mapLarge}
      open={mapOpen}
      onOpenChange={(o) => {
        p.setPanel("map", o)
        // on a phone, closing the map a row opened goes back to the list
        if (!o && !wide && chosen.jobs.length) (chosen.clear(), p.setPanel("unscheduled", true))
      }}
      stops={visitsOf(state.visits, state.meta, mapDay).filter((v) => p.shown.some((x) => x.id === v.personId))}
      peopleMenu={false}
      people={[...p.people]}
      unscheduled={pins}
      day={mapDayWords(mapDay)}
      // the flow: named circles, the pressed visit's card, a key line, and no day buttons or chips of the map's own
      onSchedule={scheduleJob}
      pressed={chosen.jobs.map((j) => j.id)}
      onPressedChange={chosen.choose}
      keyWords={{ scheduled: `Scheduled ${shortDay(mapDay)}`, unscheduled: left || chosen.one ? "Unscheduled" : "Unscheduled, next 2 weeks" }}
      driving={p.shown.map((x) => ({ id: x.id, name: firstNameOf(x.name) ?? x.name, minutes: personDay({ people: p.people, visits: state.visits, meta: state.meta, timeOff: state.timeOff }, x, mapDay).driving }))}
      hoverId={chosen.one?.id ?? hover}
      onHover={p.setHoverId}
      selectedId={p.selectedId}
      onSelect={(id) => (id && state.unscheduled.some((j) => j.id === id) ? chosen.choose([id]) : p.setSelectedId(id))}
    />
  )
  if (!wide) return <>{list}{map}</>
  // From 1280 the open map stands in the calendar's place, at the calendar's size (the stage gives the host); the list keeps its column beside it.
  return (
    <>
      {mapLarge && mapHost ? createPortal(map, mapHost) : null}
      {unscheduledOpen ? (
        <div data-slot="schedule-panels" className={`cal-enter flex w-[328px] shrink-0 flex-col overflow-hidden rounded-lg border border-border bg-background ${GRID_HEIGHT}`}>
          {list}
        </div>
      ) : null}
    </>
  )
}
