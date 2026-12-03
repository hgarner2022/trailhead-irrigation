// Whether a visit's stored start time is a time somebody CHOSE (the office, or the customer) or only the estimate the day was stacked in (docs/review/2026-12-03-time-at-once/README.md).
// Hannah, Dec 3 2026: a time that was picked is shown at once; only a visit with a day and no chosen time waits for the day-before text. Pure: no I/O, safe for any module.

/** The slice of the visit's newest `visit.scheduled` / `visit.moved` event this reads: `placeVisit` writes `detail.startTime` on it only when a person gave a time. */
export interface PlacementEvent {
  detail?: Record<string, unknown> | null
}

/**
 * True when the stored `startTime` is a chosen one. A one-off visit's time is only ever written by a person (`orderDay` leaves it alone), so it is chosen whenever it exists. A Season Pass visit's
 * `start_time` is also written by the stack (`orderDay`), so it is chosen only while it still equals the time the newest placement event recorded; once something restacks it, it is an estimate again.
 */
export function timeIsChosen(v: { isPass: boolean; startTime: string | null | undefined }, newest: PlacementEvent | undefined): boolean {
  if (!v.startTime) return false
  if (!v.isPass) return true
  return typeof newest?.detail?.startTime === "string" && newest.detail.startTime === v.startTime
}
