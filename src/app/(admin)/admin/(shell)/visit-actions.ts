"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { messagesSend } from "@/api/v1/messages/handlers"
import { passesSell } from "@/api/v1/passes/sell"
import { isRoutePerson, peopleList } from "@/api/v1/people/handlers"
import { visitsConfirm, visitsGet, visitsMove } from "@/api/v1/visits/handlers"
import { visitsNotifyMove, visitsNotifyPreview } from "@/api/v1/visits/notify"
import { scheduleCheck } from "@/api/v1/schedule/find"
import { invoicesRemind, invoicesSend } from "@/api/v1/invoices/handlers"
import { paymentsChargeCard, DECLINED } from "@/api/v1/payments/charge"
import { paymentsRecord, paymentsRefund } from "@/api/v1/payments/handlers"
import { visitsMarkClosed } from "@/api/v1/visits/money"
import { visitsCancel, visitsCreate, visitsMarkNotDone, visitsUpdate } from "@/api/v1/visits/office"
import { weekdayOf } from "@/api/v1/shared"
import { paidTotal } from "@/lib/money/words"
import type { NotDoneReason } from "@/lib/admin/visit-defaults"
import type { MoveOptions, NewPassInput, NotifyPreview, SoldPass } from "@/app/(admin)/admin/_screens/visit-actions-types"
import { act, failure, nothing, type ActionOutcome } from "./act"
import type { Ctx } from "@/api/core/context"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"

// The server actions of the visit panel, the customer panel and New visit. Each one runs a handler through
// `callApi` as the signed-in person, an admin or a tech (see act.ts: the API decides what a tech's press may do). A routine action answers with what the screen needs to offer
// Undo: where the visit was before.

export interface Where {
  day: string | null
  personId: string | null
  startTime: string | null
  /** the move texted the customer, so its Undo texts them again */
  notified?: boolean
}

/**
 * Move to a day and a time (null is any time that day), with the person the drop named, else the visit's own person, else (nobody has it)
 * the first on the schedule who works that weekday. A named or present person is never swapped for someone else: a day they do not work is
 * asked about in `schedule.check`'s words. `notify` (default true) texts the customer; Ryan's `note` goes in the text. The
 * answer says whether the move texted, so its Undo texts again (a booked time always texts, and the API refuses a silent move of one).
 */
export const moveVisitTo = async (visitId: string, day: string, time: string | null, options: MoveOptions = {}): Promise<ActionOutcome<Where>> =>
  act(async (ctx) => {
    const v = await callApi(ctx, visitsGet, { id: visitId })
    const people = (await callApi(ctx, peopleList, { active: "true" })).data.filter(isRoutePerson)
    const personId = options.personId ?? people.find((p) => p.id === v.personId)?.id ?? people.find((p) => p.workingDays.includes(weekdayOf(day)))?.id
    if (!personId) throw new ApiError("unprocessable", "No one works that day. Pick another day.")
    const notify = options.notify ?? true
    await callApi(ctx, visitsMove, { id: visitId, personId, scheduledOn: day, ...(time ? { startTime: time } : {}), notify, ...(notify && options.note?.trim() ? { note: options.note.trim() } : {}), ...(options.confirm ? { confirm: true } : {}) })
    return { day: v.scheduledOn, personId: v.personId, startTime: v.startTime, notified: notify }
  })

/**
 * A read asked from a screen: guarded and answered like `act`, but it refreshes nothing and drains nothing, because nothing changed. Through `act` each of these
 * re-rendered the whole admin page before the write that follows it (a drag on the Schedule is a check, then the move), and the page was rendered twice or more for one press.
 */
async function quietRead<T>(run: (ctx: Ctx) => Promise<T>): Promise<ActionOutcome<T>> {
  await requireAdmin("tech")
  try {
    return { ok: true, data: await run(await ctxFromSession()) }
  } catch (error) {
    return failure(error)
  }
}

/** What putting the visit on this person's day breaks, in `schedule.check`'s words (hard problems first). Only reads. */
export const checkMove = async (visitId: string, to: { day: string; personId: string; start: string | null; minutes?: number }): Promise<ActionOutcome<string[]>> =>
  quietRead(async (ctx) => {
    const out = await callApi(ctx, scheduleCheck, { visitId, personId: to.personId, day: to.day, ...(to.start ? { start: to.start } : {}), ...(to.minutes ? { durationMinutes: to.minutes } : {}) } as never)
    return [...out.hard, ...out.soft].map((c) => c.words)
  })

/** The message Notify the customer would send, already written; only reads. */
export const notifyPreview = async (visitId: string): Promise<ActionOutcome<NotifyPreview>> => quietRead((ctx) => callApi(ctx, visitsNotifyPreview, { id: visitId }))

/** Send the moved-visit message, with the words as the person edited them. */
export const notifyMove = async (visitId: string, text?: string): Promise<ActionOutcome<{ channel: "sms" | "email" }>> => act((ctx) => callApi(ctx, visitsNotifyMove, { id: visitId, ...(text ? { text } : {}) }))

/** The Customer confirmed button: `visits.confirm`. */
export const confirmDay = async (visitId: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, visitsConfirm, { id: visitId })))

/** The undo of a move: back to the day, person and time it had, or to Unscheduled when it had none. */
export const putBack = async (visitId: string, was: Where): Promise<ActionOutcome> =>
  act((ctx) =>
    nothing(
      was.day && was.personId
        ? callApi(ctx, visitsMove, { id: visitId, personId: was.personId, scheduledOn: was.day, ...(was.startTime ? { startTime: was.startTime } : {}), notify: was.notified ?? false, confirm: true })
        : callApi(ctx, visitsUpdate, { id: visitId, unscheduled: true }),
    ),
  )

export type PaidBy = { method: "check" | "venmo" | "cash"; reference?: string; amount?: number }

/** Mark complete and nothing else (`visits.markClosed`): no charge, no payment row, no invoice. How it is paid is the next step. */
export const markDone = async (visitId: string, opts: { completedOn?: string } = {}): Promise<ActionOutcome> =>
  act((ctx) => nothing(callApi(ctx, visitsMarkClosed, { id: visitId, ...opts })), "tech")

/** The Charge button: `payments.chargeCard` as the signed-in person. A declined card is a refusal in the panel's words (the row is written and the customer is emailed first), so the screen offers the other ways. */
export const chargeCard = async (visitId: string): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const row = await callApi(ctx, paymentsChargeCard, { visitId })
    if (row.status !== "succeeded") throw new ApiError("unprocessable", DECLINED)
    return undefined
  }, "tech")

/** A Refund: `payments.refund` for the whole of what is left of that payment, a negative row naming it. */
export const refundPayment = async (paymentId: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, paymentsRefund, { paymentId })))

export const undoDone = async (visitId: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, visitsMarkClosed, { id: visitId, undo: true })), "tech")

/**
 * The Done-and-owed form's Record payment: a payment row on the visit's job through `payments.record`, for what is still unpaid on the
 * visit (its price less what has arrived), or the amount typed for a visit with no price yet. A visit already paid says so and writes
 * nothing, so a double submit or a stale panel cannot post it twice; `payments.record` refuses it again and refuses a pass visit
 * charged to a card.
 */
export const recordPayment = async (visitId: string, paidBy: PaidBy): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const visit = await callApi(ctx, visitsGet, { id: visitId })
    if (visit.status !== "completed") throw new ApiError("unprocessable", "Mark the visit complete first")
    const owed = visit.amount - paidTotal([...visit.payments, ...visit.jobPaymentShares])
    if (visit.amount > 0 && owed <= 0) throw new ApiError("conflict", "This visit is already paid")
    await callApi(ctx, paymentsRecord, { jobId: visit.jobId, visitId, amount: visit.amount > 0 ? owed : (paidBy.amount ?? 0), method: paidBy.method, ...(paidBy.reference ? { reference: paidBy.reference } : {}) })
    return undefined
  }, "tech")

/** Send an invoice for a done job that still owes money: `invoices.send` freezes the lines and sends one message with the pay link; `report: false` is "Include the visit report" unticked. */
export const sendBill = async (jobId: string, options?: { report?: boolean }): Promise<ActionOutcome> =>
  act((ctx) => nothing(callApi(ctx, invoicesSend, { jobId, ...(options?.report === false ? { includeReport: false } : {}) })), "tech")

/** Remind: `invoices.remind` sends the open invoice's reminder; two presses in one day send one. */
export const remindBill = async (invoiceId: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, invoicesRemind, { id: invoiceId })))

export const markNotDone = async (visitId: string, reason: NotDoneReason, note?: string): Promise<ActionOutcome<Where>> =>
  act(async (ctx) => {
    const v = await callApi(ctx, visitsGet, { id: visitId })
    await callApi(ctx, visitsMarkNotDone, { id: visitId, reason, ...(note ? { note } : {}) })
    return { day: v.scheduledOn, personId: v.personId, startTime: v.startTime }
  })

export const editVisit = async (visitId: string, changes: { durationMinutes?: number; personId?: string; notes?: string; accessNote?: string }): Promise<ActionOutcome> =>
  act((ctx) => nothing(callApi(ctx, visitsUpdate, { id: visitId, ...changes })))

export const cancelVisit = async (visitId: string, reason?: string, opts?: { notify?: boolean; note?: string }): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, visitsCancel, { id: visitId, ...(reason ? { reason } : {}), ...(opts?.notify ? { notify: true, ...(opts.note ? { note: opts.note } : {}) } : {}) })))

export const sendText = async (customerId: string, visitId: string | undefined, text: string): Promise<ActionOutcome> =>
  act((ctx) => nothing(callApi(ctx, messagesSend, { customerId, kind: "note", text, ...(visitId ? { visitId } : {}) })), "tech")

/** The "On my way" button: the on-the-way text for a visit that is today, once per visit per day; the API answers why when it cannot go. */
export const sendOnTheWay = async (visitId: string): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const v = await callApi(ctx, visitsGet, { id: visitId })
    await callApi(ctx, messagesSend, { customerId: v.customerId, kind: "on-the-way", visitId })
    return undefined
  }, "tech")

export interface NewVisitInput {
  customerId?: string
  newCustomer?: { firstName: string; lastName: string; email?: string; phone?: string; property: { address: string; town: string } }
  /** left out when `serviceKey` is given */
  kind?: "turn-on" | "inspection" | "blowout" | "repair" | "install" | "other"
  /** the catalogue service the job is for; its kind, minutes and price rule apply */
  serviceKey?: string
  scheduledOn?: string
  startTime?: string
  durationMinutes?: number
  personId?: string
  price?: number
  notes?: string
  /** book a day that breaks a rule (the person saw the warning) */
  confirm?: boolean
}

export const createVisit = async (input: NewVisitInput): Promise<ActionOutcome<{ id: string; jobId: string }>> =>
  act(async (ctx) => {
    const made = await callApi(ctx, visitsCreate, input as never)
    return { id: made.id, jobId: made.jobId }
  })

/** New pass: `passes.sell` makes the job, the active pass, its visits with their days, the consent and the confirmation in one call. */
export const sellPass = async (input: NewPassInput): Promise<ActionOutcome<SoldPass>> =>
  act(async (ctx) => {
    const sold = await callApi(ctx, passesSell, input as never)
    return { id: sold.id, number: sold.number, firstName: sold.firstName }
  })
