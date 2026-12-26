"use client"

import { useEffect, useMemo, useState } from "react"
import { FindATime } from "@/components/blocks/FindATime"
import { TimeChips } from "@/components/blocks/TimeChips"
import { recommendedId, type OpeningSort } from "@/components/blocks/find-a-time-model"
import type { BestTimes } from "@/components/blocks/best-times"
import type { Opening } from "@/components/blocks/scheduler-panels-types"
import { askJevTime, withJevTime, type JevTime } from "@/lib/admin/jev"
import type { FindQuery } from "@/lib/admin/find-times"
import type { Town } from "@/lib/admin/types"
import type { VisitActions } from "./visit-actions-types"
import { useFoundTimes } from "./use-found-times"

// Find a time inside New job (docs/plans/2026-11-25-scheduler-design.md, 7.7), shared by the service half of the sheet. `useJobTimes` holds the picked row and what the server answered; `JobTimes` draws the lists.
// The live sheet asks the server (`actions.times`: `schedule.findTime` and `schedule.check`); the prototype hands `bestTimes` its own world, and the same blocks draw both. `fromDay`: the picked row is
// one of a hand-picked day's times ("I can only do Thursday"), not of the ranked list.

interface Rows {
  rows: readonly Opening[]
  forced: readonly Opening[]
  estimated: boolean
}

interface Args {
  actions?: VisitActions
  bestTimes?: (town: Town, minutes: number, kind?: string) => BestTimes | null
  /** the yard: the customer's property, else the town typed or on file */
  propertyId?: string
  town?: Town
  /** the sheet has a customer and may search (not a quote-first service) */
  ready: boolean
  serviceKey: string
  kind: string
  slotMinutes: number
  zones?: number
  /** the length the office typed, when it is not the service's */
  minutes: string | null
  shownMinutes: string
  day: string
  time: string
  personId: string
  firstPersonId?: string
  set: (p: { day: string; time: string; personId?: string }) => void
}

export function useJobTimes(a: Args) {
  const times = a.actions?.times
  const live = Boolean(times) && !a.bestTimes
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [fromDay, setFromDay] = useState(false)
  const [forcedTicked, setForcedTicked] = useState(false)
  const typed = a.minutes !== null && Number(a.minutes) >= 15 ? Number(a.minutes) : undefined
  const query: FindQuery | null = live && a.ready && (a.propertyId || a.town) ? { ...(a.propertyId ? { propertyId: a.propertyId } : { town: a.town }), serviceKey: a.serviceKey, ...(a.zones ? { zones: a.zones } : {}), ...(typed ? { minutes: typed } : {}) } : null
  const found = useFoundTimes(times?.find, query)
  const foundNow = found.status === "results" ? found.found : null
  const { bestTimes, ready, town, shownMinutes, slotMinutes, kind } = a
  const staticBest = useMemo(() => (!live && bestTimes && ready && town ? bestTimes(town, Number(shownMinutes) || slotMinutes, kind) : null), [live, bestTimes, ready, town, shownMinutes, slotMinutes, kind])
  const best = useMemo<Rows | null>(() => (live ? (foundNow ? { rows: foundNow.openings, forced: foundNow.forced, estimated: foundNow.estimated } : null) : staticBest ? { rows: staticBest.rows, forced: staticBest.forced ?? [], estimated: true } : null), [live, foundNow, staticBest])
  // Jev may move Recommended to another of the engine's open times (docs/JEV.md). It answers after the rows are drawn, so it only moves the mark: the picked row, and what Add job would book, stay as they are.
  const askJev = times?.jev ?? askJevTime
  const jevKey = query && foundNow?.jev && foundNow.openings.length > 1 ? JSON.stringify(query) : null
  const [jev, setJev] = useState<{ key: string; pick: JevTime | null } | null>(null)
  useEffect(() => {
    if (!jevKey) return
    let current = true
    void askJev(JSON.parse(jevKey) as FindQuery).then((pick) => current && setJev({ key: jevKey, pick }))
    return () => {
      current = false
    }
  }, [jevKey, askJev])
  const jevPick = jevKey && jev?.key === jevKey ? jev.pick : null
  const rows = useMemo(() => withJevTime(best?.rows ?? [], jevPick), [best, jevPick])
  // a day picked by hand lists that day's open starts from the same server answer, and says what the day breaks
  const handDay = live && Boolean(a.day) && (!pickedId || fromDay)
  const dayQuery = query && handDay ? { ...query, day: a.day } : null
  const dayFound = useFoundTimes(times?.day, dayQuery)
  const who = a.personId || a.firstPersonId
  const check = useFoundTimes(times?.check, dayQuery && who ? { ...dayQuery, personId: who, ...(a.time ? { start: a.time } : {}) } : null)
  const dayNow = dayFound.status === "results" ? dayFound.found : null
  const picked = pickedId ? [...rows, ...(best?.forced ?? []), ...(fromDay ? (dayNow?.openings ?? []) : [])].find((r) => r.id === pickedId) : undefined
  const pick = (row: Opening, hand: boolean) => {
    setPickedId(row.id)
    setFromDay(hand)
    setForcedTicked(false)
    a.set({ day: row.day, time: row.start, personId: row.personId })
  }
  /** the Day field or "Any time" took over: nothing is picked from a list */
  const unpick = (day: string, time: string) => {
    setPickedId(null)
    setFromDay(false)
    setForcedTicked(false)
    a.set({ day, time })
  }
  // the recommended row is the one preselected, the same opening the Unscheduled row suggests and the Schedule dialog marks
  // set while rendering (React's "adjust state when a value changes"), once per opening list, never over a day the person chose
  const [preselectedFor, setPreselectedFor] = useState<unknown>(null)
  if (best && preselectedFor !== best) {
    const stale = Boolean(pickedId) && !fromDay && ![...best.rows, ...best.forced].some((r) => r.id === pickedId)
    setPreselectedFor(best)
    if ((!a.day && !pickedId) || stale) {
      const top = best.rows.find((r) => r.id === recommendedId(best.rows))
      if (top) pick(top, false)
      else if (stale) unpick("", "")
    }
  }
  return { live, best, rows, recommended: jevPick?.id, found, query, handDay, dayFound, dayNow, problems: check.status === "results" ? check.found.problems : [], pickedId, fromDay, forcedTicked, setForcedTicked, needsTick: Boolean(picked?.conflict) && !forcedTicked, /** the chosen row breaks a rule and the office ticked Book it anyway for it, with the row's own person */ forced: Boolean(picked?.conflict) && forcedTicked && picked?.personId === a.personId, pick, unpick }
}

export type JobTimesState = ReturnType<typeof useJobTimes>

/** The lists under the Day field: that day's open starts and what it breaks (a hand-picked day), then the ranked openings (searching, the API's refusal, "Add an address to find a time", or the rows). */
export function JobTimes({ t, day, time, ready, quoteFirst, show }: { t: JobTimesState; day: string; time: string; ready: boolean; quoteFirst: boolean; show: boolean }) {
  const [sort, setSort] = useState<OpeningSort>("recommended")
  const nothing = () => undefined
  const { best, found } = t
  return (
    <>
      {t.live && t.handDay && t.query && show && (
        <div data-slot="day-times" className="flex flex-col gap-2">
          {t.dayFound.status === "error" ? (
            <p role="alert" className="type-admin-meta text-destructive">
              {t.dayFound.message}
            </p>
          ) : (
            <FindATime bare oneDay state={t.dayNow ? (t.dayNow.openings.length ? "results" : "none") : "searching"} openings={t.dayNow?.openings} sort="recommended" onSort={nothing} selectedId={t.fromDay ? t.pickedId : null} onPick={(row) => t.pick(row, true)} />
          )}
          <TimeChips legend="Start time" hideLegend density="sheet" anyTime options={[]} value={time || null} onChange={() => t.unpick(day, "")} />
          {t.problems.length > 0 && (
            <ul data-slot="place-problems" className="list-disc space-y-1 pl-5 text-foreground">
              {t.problems.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {t.live && !ready && !quoteFirst && <FindATime bare state="no-address" sort={sort} onSort={setSort} onPick={nothing} />}
      {t.live && t.query && show && found.status === "error" && (
        <p role="alert" className="type-admin-meta text-destructive">
          {found.message}
        </p>
      )}
      {t.live && t.query && show && found.status === "searching" && <FindATime bare state="searching" sort={sort} onSort={setSort} onPick={nothing} />}

      {best && show && (
        <FindATime
          bare
          state={best.rows.length || best.forced.length ? "results" : "none"}
          openings={t.rows}
          recommended={t.recommended}
          forced={best.forced}
          sort={sort}
          onSort={setSort}
          selectedId={t.fromDay ? null : t.pickedId}
          estimated={best.estimated}
          forcedTicked={t.forcedTicked}
          onForcedTicked={t.setForcedTicked}
          onPick={(row) => t.pick(row, false)}
        />
      )}
    </>
  )
}
