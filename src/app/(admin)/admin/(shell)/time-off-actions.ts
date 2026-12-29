"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { scheduleTimeOffAdd, scheduleTimeOffDecide, scheduleTimeOffRemove, scheduleTimeOffWithdraw } from "@/api/v1/schedule/time-off"
import type { TimeOffValue } from "@/components/blocks/time-off-model"
import { act, nothing, type ActionOutcome } from "./act"

// A person's time off (docs/plans/2026-11-25-scheduler-design.md, 7.9): the two actions Settings, People calls. Each runs the real handler as the signed-in person
// through `act`, which refreshes every admin page, so the Schedule's band and the People row both read what the API holds. Adding over booked visits answers
// them (they stay where they are); removing takes one day away.

/** `schedule.timeOff.add`: the form's days and hours; the visits already inside are answered as "Cassie, Erie". */
export const addTimeOff = async (value: TimeOffValue): Promise<ActionOutcome<{ visitsInside: { id: string; label: string }[] }>> =>
  act(async (ctx) => {
    const out = await callApi(ctx, scheduleTimeOffAdd, {
      personId: value.personId,
      fromDay: value.from,
      toDay: value.to,
      ...(value.allDay ? {} : { startTime: value.startTime, endTime: value.endTime }),
      ...(value.note.trim() ? { note: value.note.trim() } : {}),
    })
    return { visitsInside: out.visitsInside }
  })

/** `schedule.timeOff.remove`: one day of time off. */
export const removeTimeOff = async (id: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, scheduleTimeOffRemove, { id })))

/** `schedule.timeOff.decide`: an admin's answer to a request; `told` says whether the person has an email. */
export const answerTimeOff = async (id: string, answer: "approve" | "decline", note?: string): Promise<ActionOutcome<{ told: boolean }>> =>
  act(async (ctx) => ({ told: (await callApi(ctx, scheduleTimeOffDecide, { id, answer, ...(note ? { note } : {}) })).told }))

/** `schedule.timeOff.withdraw`: a whole request taken back, or a whole stretch of approved time off given back. */
export const withdrawTimeOff = async (id: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, scheduleTimeOffWithdraw, { id })))
