import { clockToMinutes } from "@/components/blocks/time-grid-model"
import type { TimeOffRequest } from "@/components/blocks/time-off-requests"

/** `schedule.timeOff.requests`' row as the screens read a request: times as minutes, no nulls in the words. */
export function timeOffRequestOf(r: {
  id: string
  personId: string
  personName: string
  fromDay: string
  toDay: string
  startTime: string | null
  endTime: string | null
  note: string | null
  status: TimeOffRequest["state"]
  declineNote: string | null
  visitsInside: { id: string; label: string }[]
}): TimeOffRequest {
  return {
    id: r.id,
    personId: r.personId,
    personName: r.personName,
    from: r.fromDay,
    to: r.toDay,
    start: clockToMinutes(r.startTime),
    end: clockToMinutes(r.endTime),
    note: r.note ?? "",
    state: r.status,
    ...(r.declineNote ? { declineNote: r.declineNote } : {}),
    inside: r.visitsInside,
  }
}
