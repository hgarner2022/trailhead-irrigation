"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { settingsGet, settingsUpdate } from "@/api/v1/settings/handlers"
import { visitsMove } from "@/api/v1/visits/handlers"
import { visitsUpdate } from "@/api/v1/visits/office"
import { isClosedDate } from "@/lib/settings/scheduling"
import type { DayMove, DayMoveOptions, DayMoved, DayPutBack } from "@/app/(admin)/admin/_screens/day-actions-types"
import { act, failure, nothing, type ActionOutcome } from "./act"

// The Schedule's day menu (docs/plans/2027-01-01-close-a-day-research.md): Close this day, Open this day and Move this day's visits. Each runs the API's own handlers as the signed-in person.
// Closing a day is `settings.update` section `closedDates` (an admin's; a tech is refused in the API's words): it moves nothing and tells nobody. Moving a day's visits is one `visits.move` a
// visit, each keeping its time and its person, booked over what `schedule.check` warns about because the person saw the warnings first; a customer is texted only when the button that says so
// was pressed (`notify`), each about their own visit. Into Unscheduled is `visits.update` with `unscheduled`, which tells nobody. One action, so the pages are read again once.

const MAX_VISITS = 80
const checked = <T,>(rows: readonly T[]): readonly T[] => {
  if (rows.length === 0 || rows.length > MAX_VISITS) throw new ApiError("unprocessable", "Pick a day with visits to move.")
  return rows
}
const dayOrRefuse = (day: string): string => {
  if (!isClosedDate(day)) throw new ApiError("unprocessable", "That value is not valid")
  return day
}

/** Close this day: the day joins the company's closed days. Nothing is offered on it from then on. */
export const closeDay = async (day: string): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const { closedDates } = await callApi(ctx, settingsGet, {})
    if (closedDates.dates.includes(dayOrRefuse(day))) return undefined
    return nothing(callApi(ctx, settingsUpdate, { section: "closedDates", value: { dates: [...closedDates.dates, day], yearly: closedDates.yearly } }))
  })

/** Open this day: the day leaves the closed days. A day that is closed every year is not one this opens. */
export const openDay = async (day: string): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const { closedDates } = await callApi(ctx, settingsGet, {})
    if (!closedDates.dates.includes(dayOrRefuse(day))) return undefined
    return nothing(callApi(ctx, settingsUpdate, { section: "closedDates", value: { dates: closedDates.dates.filter((d) => d !== day), yearly: closedDates.yearly } }))
  })

/** Run one call a visit; a refusal is kept with the API's words and the rest still go. */
async function each<T extends { id: string }>(rows: readonly T[], run: (row: T) => Promise<unknown>): Promise<DayMoved> {
  const out: DayMoved = { moved: [], failed: [] }
  for (const row of rows) {
    try {
      await run(row)
      out.moved.push(row.id)
    } catch (error) {
      out.failed.push({ id: row.id, message: failure(error).message })
    }
  }
  return out
}

/** Move this day's visits: to `to`, each with its own time and person, or with `to` null into Unscheduled. */
export const moveDay = async (moves: DayMove[], to: string | null, options: DayMoveOptions = {}): Promise<ActionOutcome<DayMoved>> =>
  act(async (ctx) => {
    if (to === null) return each(checked(moves), (m) => callApi(ctx, visitsUpdate, { id: m.id, unscheduled: true }))
    const day = dayOrRefuse(to)
    const notify = options.notify === true
    const note = notify ? options.note?.trim() : undefined
    return each(checked(moves), (m) => callApi(ctx, visitsMove, { id: m.id, personId: m.personId, scheduledOn: day, ...(m.startTime ? { startTime: m.startTime } : {}), notify, ...(note ? { note } : {}), confirm: true }))
  })

/** Undo of a day's move: every visit back to its own day, time and person (a customer who was texted about the move is texted again), or back to Unscheduled. */
export const putBackDay = async (rows: DayPutBack[]): Promise<ActionOutcome<DayMoved>> =>
  act((ctx) =>
    each(checked(rows), (r) =>
      r.day && r.personId
        ? callApi(ctx, visitsMove, { id: r.id, personId: r.personId, scheduledOn: r.day, ...(r.startTime ? { startTime: r.startTime } : {}), notify: r.notified ?? false, confirm: true })
        : callApi(ctx, visitsUpdate, { id: r.id, unscheduled: true }),
    ),
  )
