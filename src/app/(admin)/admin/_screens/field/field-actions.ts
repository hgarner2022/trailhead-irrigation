// The office's `VisitActions`, answered in memory for the field walk (Storybook only; nothing is sent and nothing is saved). Each one does what the live action does to the screen's state and answers in the API's own
// words when it refuses: Mark complete writes the done fact and nothing else, Undo complete is refused once a payment row exists, Cancel is refused for a job holding a payment ("This job has a payment. Refund it first."),
// a refund takes the payment back to unpaid and never deletes. The real build passes the shipped server actions in their place.
import type { Outcome } from "../action-types"
import type { VisitActions } from "../visit-actions-types"
import type { FieldStop } from "./field-model"
import { money } from "@/lib/admin/format"
import { notDoneTag } from "@/lib/admin/not-done-flow"
import { startWords } from "./field-model"
import { hoursSpan } from "@/components/blocks/time-grid-model"

export interface FieldActionHooks {
  stop: FieldStop
  update: (over: Partial<FieldStop>) => void
  /** the stop is gone (canceled) */
  drop: () => void
  /** the visit left the screen's day (moved to another day): back to the day */
  leave?: () => void
  log?: (...what: unknown[]) => void
}

/** the start a moved visit reads ("9 am"), Any time with no time; it ends when the service's own length (the visit's minutes, from the catalogue) is up */
const windowOf = (time: string | null | undefined, minutes: number): Pick<FieldStop, "window" | "opens" | "ends" | "span"> => {
  if (!time) return { window: "Any time", opens: null, ends: null }
  const [h, m] = time.split(":").map(Number)
  const opens = h! * 60 + (m ?? 0)
  return { window: startWords(time), opens, ends: opens + minutes, ...(minutes > 0 ? { span: hoursSpan(opens, opens + minutes) } : {}) }
}

const ok = <T,>(data?: T): Outcome<T> => ({ ok: true, data: data as T })

export const HAS_PAYMENT = "This job has a payment. Refund it first."

export function fieldActions({ stop, update, drop, leave, log = console.info }: FieldActionHooks): VisitActions {
  const paid = () => stop.money === "paid"
  const actions: Partial<VisitActions> = {
    markDone: async (id) => (log("mark complete", id), update({ done: true, money: "owed", moneyWord: `${money(stop.price)} unpaid` }), ok()),
    undoDone: async (id) => (paid() ? { ok: false, message: "A payment was recorded. Refund it from the job first." } : (log("undo complete", id), update({ done: false, money: "owed", moneyWord: "" }), ok())),
    move: async (id, day, time, options) => {
      const reassigned = Boolean(options?.personId && options.personId !== stop.visit?.personId)
      log("move", id, day, time, options?.personId ?? "", options?.notify === false ? "quiet" : "text")
      update({ day, notDone: undefined, ...windowOf(time, stop.visit?.minutes ?? (stop.opens !== null && stop.ends !== null ? stop.ends - stop.opens : 0)), ...(reassigned && stop.visit ? { visit: { ...stop.visit, personId: options!.personId!, personName: options!.personId === "me" ? "Ryan Garner" : stop.visit.personName } } : {}) })
      // a stop that goes to another person or another day leaves this person's day
      if (day !== stop.day || reassigned) leave?.()
      return ok({ day: stop.day, personId: null, startTime: null })
    },
    cancel: async (id, reason) => (paid() ? { ok: false, message: HAS_PAYMENT } : (log("cancel", id, reason ?? ""), drop(), ok())),
    refundPayment: async (id) => (log("refund", id), update({ money: "owed", moneyWord: `${money(stop.price)} unpaid` }), ok()),
    edit: async (id, changes) => (log("edit", id, changes), ok()),
    confirmDay: async (id) => (log("customer confirmed", id), ok()),
    putBack: async (id) => (log("put back", id), update({ notDone: undefined }), ok()),
    markNotDone: async (id, reason, note) => (log("not complete", id, reason, note ?? ""), update({ notDone: notDoneTag(reason) }), ok({ day: stop.day, personId: null, startTime: null })),
    updateProperty: async (id, changes) => (log("update property", id, changes), update({ yard: { ...(stop.yard ?? { mustBeHome: false }), ...(Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v ?? undefined])) as object) } as FieldStop["yard"] }), ok()),
    addNote: async (...args: unknown[]) => (log("note", ...args), { ok: true, data: undefined }) as never,
    sendText: async (customerId, visitId, text) => (log("send text", customerId, visitId, text), ok()),
    sendOnTheWay: async (id) => (log("on my way", id), ok()),
  }
  return actions as VisitActions
}
