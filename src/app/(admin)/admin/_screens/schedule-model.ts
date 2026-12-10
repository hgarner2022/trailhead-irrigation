/**
 * The pure derivation behind the Schedule's Unscheduled list (`trayItems`): every visit that has no day. The calendar itself (`weekOf`, `dayVisits` and the rest) lives in
 * `src/lib/admin/calendar.ts`, and the live Schedule's world is `src/lib/admin/schedule-live.ts`.
 */
import type { AdminData, Pass, PassVisit, TimingPreference, Visit } from "@/lib/admin/types"
import { TIMING_PREFERENCES, TIME_ZONE, fullName, preferenceOf } from "@/lib/admin/format"
import { passVisitJob } from "@/lib/admin/jobs"
import { visitMonth } from "@/lib/admin/metrics"

/** A visit that needs a day: one of an active pass, or the first visit of a one-off job taken with no day. */
export interface TrayItem {
  id: string
  clientId: string
  clientName: string
  town: Visit["town"]
  kind: Visit["kind"]
  /** "May", "July", "October"; empty for a one-off job, which has no window */
  window: string
  preference?: TimingPreference
  /** set for a visit of a Season Pass, absent for a one-off job's visit */
  passId?: string
  /** the customer must be there and picks the day themselves; Schedule leaves it in the list. The tray no longer sets it (a job that needs a day is a job that needs a day), but a caller may. */
  awaitingPick?: boolean
  /** sortable: the first day of the window's month in the pass's season */
  sortKey: string
}

const rank = (p?: TimingPreference) => (p ? TIMING_PREFERENCES.indexOf(p) : 1)

function passItem(pass: Pass, visit: PassVisit): TrayItem {
  const month = visitMonth(visit)
  const preference = preferenceOf(pass, visit.kind) ?? undefined
  return {
    // The visit's own id when the pass carries it, so Place moves the real visit; a stand-in only in the catalog's fixtures.
    id: visit.id ?? `tray-${pass.id}-${visit.kind}`,
    clientId: pass.clientId,
    clientName: fullName(pass.firstName, pass.lastName),
    town: pass.town,
    kind: visit.kind,
    window: visit.window,
    // Used to put earlier customers first inside a window; never shown (the list says what each job needs, a day).
    preference: visit.kind === "inspection" ? undefined : preference,
    passId: pass.id,
    sortKey: `${pass.season}-${String(month ?? 12).padStart(2, "0")}-01`,
  }
}

/** A one-off job's visit with no day: the office took the call and has not given it a day yet. */
function oneOffItem(visit: Visit): TrayItem {
  return { id: visit.id, clientId: visit.clientId, clientName: visit.clientName, town: visit.town, kind: visit.kind, window: "", awaitingPick: visit.awaitingPick, sortKey: "0" }
}

/**
 * What the "Unscheduled" list shows: every visit that has no day. The visits of ACTIVE passes (a job with a day is never
 * here, the state is read off the visit row by `passVisitJob`, the one derivation, and a pending pass's jobs never are: an
 * unpaid attempt is not a customer) and the visits of one-off jobs the app owns (a call taken with no day). Open jobs
 * from the calendar feed are left out (the app cannot place them). One-off visits first (a customer is waiting for a
 * call back), then the earliest window, earlier preferences before later ones inside a window. A visit the screen has
 * put on the calendar since the data was read is left out by its id.
 */
export function trayItems(data: Pick<AdminData, "visits" | "passes">): TrayItem[] {
  const placedIds = new Set(data.visits.filter((v) => v.startAt && v.status !== "cancelled").map((v) => v.id))
  const oneOffs = data.visits.filter((v) => v.jobId && !v.isPass && !v.passId && v.status === "unscheduled" && !v.startAt).map(oneOffItem)
  return [
    ...data.passes
      .filter((p) => p.status === "active")
      .flatMap((p) => p.visits.filter((v) => passVisitJob(p, v, "", TIME_ZONE).state === "needs-a-day").map((v) => passItem(p, v))),
    ...oneOffs,
  ]
    .filter((item) => !placedIds.has(item.id))
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey) || rank(a.preference) - rank(b.preference) || a.clientName.localeCompare(b.clientName))
}
