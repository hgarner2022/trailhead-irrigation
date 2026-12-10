import type { Action, ProtoState } from "./design/schedule-prototype-model"
import { reduce } from "./design/schedule-prototype-model"
import type { WorldStore } from "./design/schedule-world-store"
import type { Outcome } from "./action-types"
import type { VisitActions } from "./visit-actions-types"

// What the live Schedule does with each of the prototype's changes (docs/DESIGN.md, "Schedule calendar"). The calendar shows the change at once; the API's own handlers are called with the app's own actions, and a refusal
// puts the visit back with the API's words. Nothing here texts a customer on its own: a change calls `visits.move` with `notify` true only when the action says the person pressed a button that tells the customer
// (the Schedule dialog's "and notify the customer"); a quiet drag, a resize and an Undo send `notify` false. A move the API would text about by itself (a booked time, a chosen time) never gets here: the Move dialog
// takes it (`takeMove`). Pure but for the calls it is given.

const pad = (n: number) => String(n).padStart(2, "0")
/** 570 to "09:30"; null is Any time. */
export const hhmm = (minutes: number | null): string | null => (minutes === null ? null : `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`)

/**
 * Does a drop on the clock have to go through the Move dialog? The API tells the customer by itself about a booked time (a told window, a time on a one-off) and about any time somebody chooses, and refuses
 * to move either without the text ("Move it and text them"), so a quick drop that would change one is the dialog's: its "Move and text the customer" is the button that says so. A drop that changes only the
 * day or the person of a visit with no booked time goes through quietly. A drop where the visit already is changes nothing and needs no dialog.
 */
export function needsMoveDialog(visit: { timeBooked?: boolean } | undefined, now: { day: string; personId: string; start: number | null }, to: { day: string; personId: string; start: number | null }): boolean {
  if (now.day === to.day && now.personId === to.personId && now.start === to.start) return false
  return Boolean(visit?.timeBooked) || now.start !== to.start
}

export interface LiveEffects {
  actions: VisitActions
  /** the app's data changed under the screen: read it again */
  refresh: () => void
}

/** The calls an action makes, one after the other; the first refusal stops them and is returned. */
async function callsOf(a: Action, before: ProtoState, { actions }: LiveEffects, told: Set<string>): Promise<Outcome> {
  if (a.type === "resize") return actions.edit(a.id, { durationMinutes: a.minutes })
  if (a.type !== "move" && a.type !== "place") return { ok: true, data: undefined }
  const id = a.type === "move" ? a.id : a.jobId
  const was = a.type === "move" ? before.visits.find((b) => b.id === id) : undefined
  const to = a.to
  const placed = !was || was.day !== to.day || was.personId !== to.personId || was.start !== to.start
  if (placed) {
    // a start that did not change is not sent: the API reads a sent time as one the office chose (and always tells the customer)
    const sendStart = !was || was.start !== to.start ? hhmm(to.start) : null
    const notify = Boolean(a.notified)
    const out = await actions.move(id, to.day, sendStart, { personId: to.personId, notify })
    if (!out.ok) return out
    if (notify) told.add(id)
  }
  if (a.minutes !== undefined && a.minutes !== (was?.minutes ?? a.minutes)) return actions.edit(id, { durationMinutes: a.minutes })
  if (a.type === "place" && a.minutes !== undefined) {
    const job = before.unscheduled.find((j) => j.id === id)
    if (job && job.minutes !== a.minutes) return actions.edit(id, { durationMinutes: a.minutes })
  }
  return { ok: true, data: undefined }
}

/** The store the screen draws: every change goes to the calendar first, then to the API; a refusal is put back and said. */
export function liveStore(store: WorldStore, fx: LiveEffects): WorldStore {
  const told = new Set<string>()
  const fail = (before: ProtoState, message: string) =>
    store.update((s) => reduce({ ...s, visits: before.visits, unscheduled: before.unscheduled, was: before.was, meta: before.meta, toast: null }, { type: "say", message }))
  return {
    ...store,
    dispatch(a) {
      const before = store.getSnapshot()
      if (a.type === "undo") {
        const snap = before.toast?.undo
        store.dispatch(a)
        if (snap) void undoCalls(before, snap, fx, told).then((out) => (out.ok ? fx.refresh() : (store.dispatch({ type: "say", message: out.message }), fx.refresh())))
        return
      }
      store.dispatch(a)
      if (a.type !== "move" && a.type !== "place" && a.type !== "resize") return
      void callsOf(a, before, fx, told).then((out) => (out.ok ? fx.refresh() : fail(before, out.message)))
    },
  }
}

/** Undo: every visit that differs from the snapshot goes back to where it was (a visit that was waiting for a day goes back to Unscheduled), a length that changed goes back too. */
async function undoCalls(now: ProtoState, snap: NonNullable<ProtoState["toast"]>["undo"], { actions }: LiveEffects, told: Set<string>): Promise<Outcome> {
  if (!snap) return { ok: true, data: undefined }
  for (const b of snap.visits) {
    const cur = now.visits.find((x) => x.id === b.id)
    if (!cur) continue
    if (cur.day !== b.day || cur.personId !== b.personId || cur.start !== b.start) {
      const out = await actions.putBack(b.id, { day: b.day, personId: b.personId, startTime: hhmm(b.start), notified: told.has(b.id) })
      if (!out.ok) return out
    }
    if (cur.minutes !== b.minutes) {
      const out = await actions.edit(b.id, { durationMinutes: b.minutes })
      if (!out.ok) return out
    }
  }
  // a job that was placed goes back to having no day
  for (const j of snap.unscheduled) {
    if (!now.visits.some((x) => x.id === j.id)) continue
    const out = await actions.putBack(j.id, { day: null, personId: null, startTime: null })
    if (!out.ok) return out
  }
  return { ok: true, data: undefined }
}
