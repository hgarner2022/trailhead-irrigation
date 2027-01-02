import type { Action, ProtoState } from "./design/schedule-prototype-model"
import { reduce } from "./design/schedule-prototype-model"
import type { WorldStore } from "./design/schedule-world-store"
import type { Outcome } from "./action-types"
import type { VisitActions } from "./visit-actions-types"
import type { DayActions, DayMoved, DayPutBack } from "./day-actions-types"
import { movableOn } from "./design/schedule-prototype-model"

// What the live Schedule does with each of the prototype's changes (docs/DESIGN.md, "Schedule calendar"). The calendar shows the change at once; the API's own handlers are called with the app's own actions, and a refusal
// puts the visit back with the API's words. Nothing here texts a customer on its own: a change calls `visits.move` with `notify` true only when the action says the person pressed a button that tells the customer
// (the Schedule dialog's "and notify the customer"); a drag, a resize and an Undo send `notify` false, whatever the visit holds: a move never texts on its own (decision D5), and the toast's Notify the customer
// opens the ready message. A move the server warns about (`schedule.check`) is asked first with its words and sent with `confirm` only after "Move anyway". Pure but for the calls it is given.

const pad = (n: number) => String(n).padStart(2, "0")
/** 570 to "09:30"; null is Any time. */
export const hhmm = (minutes: number | null): string | null => (minutes === null ? null : `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`)

export interface LiveEffects {
  actions: VisitActions
  /** the day menu's actions (Close this day, Move this day's visits): an admin's. Without them the menu is not drawn */
  day?: DayActions
}

/** What a day's move answered, as the one line the toast says when some visits stayed: the first refusal in the API's words. */
const stayed = (out: DayMoved, before: ProtoState): string | null => {
  const first = out.failed[0]
  if (!first) return null
  const who = before.meta[first.id]?.customer
  const rest = out.failed.length > 1 ? ` (and ${out.failed.length - 1} more)` : ""
  return `${who ? `${who}: ` : ""}${first.message}${rest}`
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
    // the time goes with every move: a move sent with no time clears it. The API keeps who chose a time that did not change.
    const sendStart = hhmm(to.start)
    const notify = Boolean(a.notified)
    // Undo answers for the last move only: an earlier one that told the customer does not make this one's Undo text them
    told.delete(id)
    const out = await actions.move(id, to.day, sendStart, { personId: to.personId, notify, ...(a.confirmed ? { confirm: true } : {}) })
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
        if (snap) void undoCalls(before, snap, fx, told).then((out) => (out.ok ? undefined : store.dispatch({ type: "say", message: out.message })))
        return
      }
      store.dispatch(a)
      const day = fx.day
      if (day && (a.type === "close-day" || a.type === "open-day")) {
        // the calendar shows it at once; a refusal puts the day back as it was and says why
        void (a.type === "close-day" ? day.close(a.day) : day.open(a.day)).then((out) => (out.ok ? undefined : store.update((s) => reduce({ ...s, closed: before.closed, toast: null }, { type: "say", message: out.message }))))
        return
      }
      if (day && a.type === "move-day") {
        const moving = movableOn(before, a.day)
        if (moving.length === 0) return
        const notify = a.to !== null && Boolean(a.notified)
        for (const b of moving) told.delete(b.id)
        void day.move(moving.map((b) => ({ id: b.id, personId: b.personId, startTime: hhmm(b.start) })), a.to, { notify, ...(notify && a.note ? { note: a.note } : {}) }).then((out) => {
          if (!out.ok) return fail(before, out.message)
          if (notify) for (const id of out.data.moved) told.add(id)
          // the visits the API refused are where they were once the page's data is read again; say which
          const line = stayed(out.data, before)
          if (line) store.dispatch({ type: "say", message: line })
        })
        return
      }
      if (a.type !== "move" && a.type !== "place" && a.type !== "resize") return
      void callsOf(a, before, fx, told).then((out) => (out.ok ? undefined : fail(before, out.message)))
    },
  }
}

/** Undo: every visit that differs from the snapshot goes back to where it was (a visit that was waiting for a day goes back to Unscheduled), a length that changed goes back too. */
async function undoCalls(now: ProtoState, snap: NonNullable<ProtoState["toast"]>["undo"], { actions, day }: LiveEffects, told: Set<string>): Promise<Outcome> {
  if (!snap) return { ok: true, data: undefined }
  const back: DayPutBack[] = []
  const lengths: { id: string; minutes: number }[] = []
  const waiting = new Set(now.unscheduled.map((j) => j.id))
  for (const b of snap.visits) {
    const cur = now.visits.find((x) => x.id === b.id)
    // a visit of a day that was moved into Unscheduled goes back to its day
    if (!cur ? waiting.has(b.id) : cur.day !== b.day || cur.personId !== b.personId || cur.start !== b.start) back.push({ id: b.id, day: b.day, personId: b.personId, startTime: hhmm(b.start), notified: told.has(b.id) })
    if (cur && cur.minutes !== b.minutes) lengths.push({ id: b.id, minutes: b.minutes })
  }
  // a job that was placed goes back to having no day
  for (const j of snap.unscheduled) if (now.visits.some((x) => x.id === j.id)) back.push({ id: j.id, day: null, personId: null, startTime: null })
  if (day && back.length > 1) {
    // a whole day's move is undone in one call, so the pages are read again once
    const out = await day.putBack(back)
    if (!out.ok) return out
    const line = stayed(out.data, now)
    if (line) return { ok: false, message: line }
  } else {
    for (const r of back) {
      const out = await actions.putBack(r.id, { day: r.day, personId: r.personId, startTime: r.startTime, ...(r.notified !== undefined ? { notified: r.notified } : {}) })
      if (!out.ok) return out
    }
  }
  for (const l of lengths) {
    const out = await actions.edit(l.id, { durationMinutes: l.minutes })
    if (!out.ok) return out
  }
  return { ok: true, data: undefined }
}
