"use client"

import { useEffect, useMemo, useState } from "react"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/components/blocks/EmptyState"
import { CalendarLegend } from "@/components/blocks/CalendarLegend"
import { MonthGrid } from "@/components/blocks/MonthGrid"
import { TimeGrid } from "@/components/blocks/TimeGrid"
import type { GridBlock } from "@/components/blocks/time-grid-model"
import { monthOf } from "@/components/blocks/month-grid-model"
import { columnsFor, monthDays } from "./schedule-prototype-view"
import { VisitsList } from "../VisitsList"
import { adminDataOf, nowOn } from "./schedule-admin-data"
import { driveLines, routeOf } from "./schedule-engine"
import type { Proto } from "./use-schedule-prototype"
import { CLOSED_WORD } from "./day-tools-words"

// What sits under the toolbar: the clock for Week and Day (the Unscheduled rows and the grid share one drag provider, made by the screen), the month for Month, a line for List.
// A time off band goes to Settings, People in the prototype; on the live Schedule a person's name and their band open the Time off dialog (`timeOffFor`).

export function ScheduleProtoCalendar({ p, ghost }: { p: Proto; /** the pressed Unscheduled visit at its Recommended time: drawn, and counted nowhere */ ghost?: GridBlock | null }) {
  const { state, view, day } = p
  // The fade (`cal-fade`, a veil that lifts) is for a view the person changed to. The first draw has none: the calendar is at full strength at once, however slow the page is to wake
  // (a veil that waits for its animation left the whole Schedule looking faded on open). A phone's own move to the Day view just after opening is part of opening.
  const [seen, setSeen] = useState(view)
  const [settled, setSettled] = useState(false)
  const [changed, setChanged] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(true), 500)
    return () => window.clearTimeout(id)
  }, [])
  if (seen !== view) {
    setSeen(view)
    if (settled) setChanged(true)
  }
  const fade = changed && "cal-fade"
  // hiding a person is a view: their stops and time off leave every view below, and the counts describe only the people shown
  const lockedFor = p.live?.lockedFor
  const lockedOf = <T extends { personId: string }>(bs: T[]): (T & { locked?: boolean })[] => (lockedFor ? bs.map((b) => (lockedFor(b.personId) ? { ...b, locked: true } : b)) : bs)
  const visits = useMemo(() => state.visits.filter((b) => p.shown.some((x) => x.id === b.personId)), [state.visits, p.shown])
  // a closed day is everyone's whole day off on the clock, and its head says Closed
  const closed = state.closed
  const timeOff = useMemo(() => [...state.timeOff.filter((o) => p.shown.some((x) => x.id === o.personId)), ...(closed ?? []).flatMap((d) => p.shown.map((x) => ({ id: `closed-${d}-${x.id}`, personId: x.id, day: d, start: null, end: null, closed: true })))], [state.timeOff, p.shown, closed])
  const drives = useMemo(() => allDriveLines(visits, state.meta, p.shown), [visits, state.meta, p.shown])
  // the visit under the pointer in Unscheduled: the days its customer asked for (the Preference) carry a quiet mark on their heads
  const asked = p.live ? undefined : state.unscheduled.find((j) => j.id === p.hoverId)?.preference
  const listData = useMemo(() => adminDataOf({ visits, meta: state.meta }, p.people, p.moneyOf), [visits, state.meta, p.people, p.moneyOf])
  // List is the product's own visits grid over this calendar; a row opens the visit as a block does
  if (view === "list") {
    const hiddenFilter = p.hidden.length ? [{ column: "personId", values: p.shown.map((x) => x.id) }] : []
    // the live Schedule's List is the app's own visits (real money, every column); the prototype's is the calendar's
    const filters = [...hiddenFilter, ...(p.listFilters ?? [])]
    return <VisitsList key={p.hidden.join()} data={p.listData ?? listData} today={p.listData ? (p.listToday ?? nowOn(p.today)) : nowOn(p.today)} forJob={p.forJob} onOpenVisit={p.onSelect} rowOpens defaultFilters={filters.length ? filters : undefined} />
  }
  // no one takes visits yet (an empty app): the admin's own empty words in place of a blank page
  if (p.people.length === 0) return <EmptyState title="No visits yet" line="Visits appear here as passes are sold and work is booked. Add one with New job." />
  if (view === "month")
    return (
      <>
      {!monthDays(visits, timeOff, p.shown).some((d) => d.day.startsWith(monthOf(day))) && <EmptyState size="sm" title="No visits yet." />}
      <MonthGrid
        className={cn(fade, "relative")}
        month={monthOf(day)}
        days={monthDays(visits, timeOff, p.shown)}
        people={p.shown}
        today={p.today}
        selectedDay={day}
        phoneHead={false}
        head={false}
        onOpenDay={p.openDay}
        onMonthChange={(m) => p.setDay(`${m}-01`)}
      />
      </>
    )
  return (
    <>
    <TimeGrid
      key={view}
      className={cn(fade, "min-w-0")}
      people={p.shown}
      allPeople={p.people}
      personRow={false}
      columns={columnsFor(view, day, p.shown, visits, state.meta, p.today, timeOff).map((c) => (asked && c.day >= asked.from && c.day <= asked.to ? { ...c, mark: { label: asked.label, title: `Preference: ${asked.label}` } } : c)).map((c) => (closed?.includes(c.day) ? { ...c, caption: CLOSED_WORD } : c))}
      blocks={[...lockedOf(visits.filter((b) => b.start !== null)), ...(ghost ? [ghost] : [])]}
      // a visit with a day and no time (the app's data has them: a one-off the office gave a day only) sits in the Any time strip under the day head; the prototype's world has none
      anytime={lockedOf(visits.filter((b) => b.start === null))}
      timeOff={timeOff}
      drives={drives}
      now={p.now}
      selectedId={p.selectedId}
      hoverId={p.hoverId ?? undefined}
      showPersonNames={view === "day"}
      onSelect={p.onSelect}
      onHover={p.setHoverId}
      onMove={p.onMove}
      onResize={p.onResize}
      onDropExternal={p.onDropExternal}
      onTimeOffClick={
        p.timeOffFor
          ? (id) => {
              const off = state.timeOff.find((o) => o.id === id)
              if (off && p.timeOffFor!.may(off.personId)) p.timeOffFor!.open({ personId: off.personId, day: off.day, offId: id })
            }
          : p.onOpenSettings
            ? () => p.onOpenSettings?.()
            : undefined
      }
      personPress={p.timeOffFor ? { may: p.timeOffFor.may, open: (personId, d) => p.timeOffFor!.open({ personId, day: d }) } : undefined}
      onCreateAt={p.onNewJob ? (at) => p.onNewJob?.(at.day) : undefined}
      onToday={() => p.setDay(p.today)}
      onOpenDay={view === "week" ? p.openDay : undefined}
    />
    <CalendarLegend defaultOpen={false} className="mt-1" />
    </>
  )
}

/** The drive into every timed stop from the one before it, for every person and day on the calendar. */
function allDriveLines(visits: Proto["state"]["visits"], meta: Proto["state"]["meta"], people: Proto["people"]): Map<string, number> {
  const out = new Map<string, number>()
  for (const day of new Set(visits.map((b) => b.day))) for (const person of people) for (const [id, minutes] of driveLines(visits, meta, person.id, day)) out.set(id, minutes)
  return out
}
