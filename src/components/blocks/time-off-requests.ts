import { shortDay } from "@/lib/admin/format"
import { hoursSpan } from "./time-grid-model"

// A request for time off (docs/plans/2026-12-28-personal-settings-time-off-research.md): a tech asks, an admin answers. Pending blocks nothing on the
// Schedule; approved is time off like any other; declined is kept so the person can read the answer. Pure: the words every screen says about one.

export type RequestState = "pending" | "approved" | "declined"

export interface TimeOffRequest {
  id: string
  personId: string
  personName: string
  /** YYYY-MM-DD; `to` equals `from` for one day */
  from: string
  to: string
  /** minutes from midnight; both null is all day */
  start: number | null
  end: number | null
  /** the person's own note, staff only */
  note: string
  state: RequestState
  /** the line an admin gave with Decline */
  declineNote?: string
  /** visits already on those days for that person, "Cassie, Erie": what the approver sees before answering */
  inside?: readonly { id: string; label: string }[]
}

export const STATE_WORDS: Record<RequestState, string> = { pending: "Pending", approved: "Approved", declined: "Declined" }

/** "Fri, Apr 23", "Mon, May 3 to Wed, May 5", "Fri, Apr 23, 12 to 2 pm". */
export function requestWords(r: Pick<TimeOffRequest, "from" | "to" | "start" | "end">): string {
  const days = r.to && r.to !== r.from ? `${shortDay(r.from)} to ${shortDay(r.to)}` : shortDay(r.from)
  return r.start === null || r.end === null ? days : `${days}, ${hoursSpan(r.start, r.end)}`
}

/** Pending first (they wait on somebody), then by first day. */
export function sortRequests<T extends Pick<TimeOffRequest, "state" | "from">>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => Number(b.state === "pending") - Number(a.state === "pending") || a.from.localeCompare(b.from))
}

/** The Home row an admin gets: "Time off request: Aaron Lee asked for Fri, Apr 23". */
export const requestRowWords = (r: TimeOffRequest) => `Time off request: ${r.personName} asked for ${requestWords(r)}`
