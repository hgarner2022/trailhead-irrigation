// The office's `VisitActions`, answered in memory for the field walk (Storybook only; nothing is sent and nothing is saved). Each one does what the live action does to the screen's state and answers in the API's own
// words when it refuses: Mark done writes the done fact and nothing else, Undo done is refused once a payment row exists, Cancel is refused for a job holding a payment ("This job has a payment. Refund it first."),
// a refund takes the payment back to unpaid and never deletes. The real build passes the shipped server actions in their place.
import type { Outcome } from "../action-types"
import type { VisitActions } from "../visit-actions-types"
import type { FieldStop } from "./field-model"
import { money } from "@/lib/admin/format"

export interface FieldActionHooks {
  stop: FieldStop
  update: (over: Partial<FieldStop>) => void
  /** the stop leaves the day (moved, canceled) */
  drop: () => void
  log?: (...what: unknown[]) => void
}

const ok = <T,>(data?: T): Outcome<T> => ({ ok: true, data: data as T })

export const HAS_PAYMENT = "This job has a payment. Refund it first."

export function fieldActions({ stop, update, drop, log = console.info }: FieldActionHooks): VisitActions {
  const paid = () => stop.money === "paid"
  const actions: Partial<VisitActions> = {
    markDone: async (id) => (log("mark done", id), update({ done: true, money: "owed", moneyWord: `${money(stop.price)} unpaid` }), ok()),
    undoDone: async (id) => (paid() ? { ok: false, message: "A payment was recorded. Refund it from the job first." } : (log("undo done", id), update({ done: false, money: "owed", moneyWord: "" }), ok())),
    move: async (id, day, time, options) => (log("move", id, day, time, options?.notify === false ? "quiet" : "text"), day === stop.day ? (update({ window: time ?? "Any time" }), ok({ day: stop.day, personId: null, startTime: null })) : (drop(), ok({ day: stop.day, personId: null, startTime: null }))),
    cancel: async (id, reason) => (paid() ? { ok: false, message: HAS_PAYMENT } : (log("cancel", id, reason ?? ""), drop(), ok())),
    refundPayment: async (id) => (log("refund", id), update({ money: "owed", moneyWord: `${money(stop.price)} unpaid` }), ok()),
    edit: async (id, changes) => (log("edit", id, changes), ok()),
    confirmDay: async (id) => (log("customer confirmed", id), ok()),
    putBack: async (id) => (log("put back", id), ok()),
    markNotDone: async (id, reason, note) => (log("not done", id, reason, note ?? ""), ok({ day: stop.day, personId: null, startTime: null })),
    updateProperty: async (id, changes) => (log("update property", id, changes), update({ yard: { ...(stop.yard ?? { mustBeHome: false }), ...(Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v ?? undefined])) as object) } as FieldStop["yard"] }), ok()),
    addNote: async (...args: unknown[]) => (log("note", ...args), { ok: true, data: undefined }) as never,
    sendText: async (customerId, visitId, text) => (log("send text", customerId, visitId, text), ok()),
    sendOnTheWay: async (id) => (log("on my way", id), ok()),
  }
  return actions as VisitActions
}
