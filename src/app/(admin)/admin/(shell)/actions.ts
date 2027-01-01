"use server"

import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import { redirect } from "next/navigation"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { messagesRefreshDelivery } from "@/api/v1/messages/handlers"
import { alertsDismiss } from "@/api/v1/alerts/handlers"
import { apiKeysCreate, apiKeysRevoke } from "@/api/v1/apikeys/handlers"
import { consentsRecord } from "@/api/v1/customers/handlers"
import { eventsNote } from "@/api/v1/events/handlers"
import { invoicesRemind } from "@/api/v1/invoices/handlers"
import { propertiesAtAddress, propertiesCreate, propertiesUpdate } from "@/api/v1/properties/handlers"
import { passesAddInspection, passesCancel, passesResendConfirmation, passesSendCardUpdateLink, passesSkipVisit, passesUpdatePreference } from "@/api/v1/passes/handlers"
import { servicesDeactivate, servicesDelete, servicesUpdate } from "@/api/v1/services/handlers"
import { areasCreate, areasDelete, areasUpdate } from "@/api/v1/areas/handlers"
import { peopleCreate, peopleDeactivate, peopleUpdate } from "@/api/v1/people/handlers"
import { visitsGet, visitsMove } from "@/api/v1/visits/handlers"
import { visitsMarkClosed } from "@/api/v1/visits/money"
import { webhooksCreate, webhooksDelete, webhooksTest } from "@/api/v1/webhooks/handlers"
import type { YardChanges } from "@/app/(admin)/admin/_screens/visit-actions-types"
import type { Attention, OrganizationSettings, ServiceItem, TimingPreference, Town } from "@/lib/admin/types"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { customerUrl, jobUrl } from "@/lib/admin/links"
import { customersSendCardUpdateLink } from "@/api/v1/customers/card-link"
import { retryQueueTasks } from "@/lib/admin/queue-retry"
import { timelineOf, type TimelineLine } from "@/lib/events/timeline"
import { act, adminOnly, failure, nothing, type ActionOutcome } from "./act"
import { NUMBER_ROW_KEY } from "@/lib/admin/undelivered"
import { chargeCard } from "./visit-actions"
import { toApiScopes } from "./key-scopes"
import { saveSettings as writeSettings, type SeenSettings } from "./settings-save"

// The admin's server actions for passes, the schedule, settings and Home (the visit and customer actions are in
// visit-actions.ts). The shape of every action is in act.ts.

// Passes ------------------------------------------------------------------------------------------------------------

export const resendConfirmation = async (passId: string) => act((ctx) => nothing(callApi(ctx, passesResendConfirmation, { id: passId })))

export const sendCardUpdateLink = async (passId: string) => act((ctx) => nothing(callApi(ctx, passesSendCardUpdateLink, { id: passId })))

/** The card link for any customer, with or without a pass: `customers.sendCardUpdateLink`. */
export const sendCustomerCardLink = async (customerId: string) => act((ctx) => nothing(callApi(ctx, customersSendCardUpdateLink, { id: customerId })))

export const cancelPass = async (passId: string, reason?: string) => act((ctx) => nothing(callApi(ctx, passesCancel, { id: passId, ...(reason ? { reason } : {}) })))

export const addInspection = async (passId: string) => act((ctx) => nothing(callApi(ctx, passesAddInspection, { id: passId })))

export const changePreference = async (passId: string, kind: "turn-on" | "blowout", preference: TimingPreference) =>
  act((ctx) => nothing(callApi(ctx, passesUpdatePreference, { id: passId, kind, preference })))

export const skipVisit = async (passId: string, kind: "turn-on" | "inspection" | "blowout", reason?: string) => act((ctx) => nothing(callApi(ctx, passesSkipVisit, { id: passId, kind, ...(reason ? { reason } : {}) })))

/** The Property block's Save: the yard's facts and, for the office, its corrected address, written on the property through `properties.update`. */
export const updateProperty = async (propertyId: string, changes: YardChanges) => act((ctx) => nothing(callApi(ctx, propertiesUpdate, { id: propertyId, ...changes })))

/** Add property on the customer's page: another home, or the new one of a customer who moved (`properties.create`). */
export const addProperty = async (customerId: string, at: { address: string; town: Town }, yard: YardChanges) => act((ctx) => nothing(callApi(ctx, propertiesCreate, { customerId, ...yard, ...at })))

/** Who else is at the address being typed for a property, or for one being added to a customer; a read, so nothing is refreshed. */
export const whoIsAt = async (of: { propertyId: string } | { customerId: string }, address: string, town: Town): Promise<ActionOutcome<string | null>> => {
  await requireAdmin("tech")
  try {
    return { ok: true, data: (await callApi(await ctxFromSession(), propertiesAtAddress, { ...of, address, town })).customer?.name ?? null }
  } catch (error) {
    return failure(error)
  }
}

/** The Messages block's Check delivery: asks Twilio about the newest texts with no final report and answers how many it checked. Anyone who may collect may press it. */
export const checkDelivery = async (): Promise<ActionOutcome<number>> =>
  act(async (ctx) => (await callApi(ctx, messagesRefreshDelivery, { limit: 50 })).length)

// Schedule ----------------------------------------------------------------------------------------------------------

/** Place and drag: give a visit to a person on a day. A refusal comes back in the API's words and the block snaps back. */
export const moveVisit = async (visitId: string, personId: string, scheduledOn: string) => act((ctx) => nothing(callApi(ctx, visitsMove, { id: visitId, personId, scheduledOn })))

/** A visit nobody closed in the field, marked complete by hand; a pass visit is then charged. */
export const markVisitClosed = async (visitId: string, completedOn?: string) => act((ctx) => nothing(callApi(ctx, visitsMarkClosed, { id: visitId, ...(completedOn ? { completedOn } : {}) })))

// Settings ----------------------------------------------------------------------------------------------------------

/** Save on the Settings page: the whole screen's settings, written as people, areas and sections. */
export const saveSettings = async (settings: OrganizationSettings, services?: ServiceItem[], seen?: SeenSettings) => act((ctx) => nothing(writeSettings(ctx, settings, services, seen)))

/**
 * Remove a service from Settings, at once: every row of it (a service sold by zone band is several). Each is deleted when the API allows it (nothing has used it and
 * no code reads it by key); when any row is refused as used or built in, every row is switched off instead (`services.deactivate`: not offered, kept for its old jobs).
 * `deleted` says which happened.
 */
export const removeService = async (ids: string[]) =>
  act(async (ctx) => {
    if (ids.length === 0 || ids.length > 8) throw new ApiError("unprocessable", "Pick one service to remove.")
    let deleted = true
    for (const id of ids) {
      try {
        if (deleted) await callApi(ctx, servicesDelete, { id })
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "conflict") throw error
        deleted = false
      }
    }
    if (!deleted) for (const id of ids) await callApi(ctx, servicesDeactivate, { id }).catch((error) => { if (!(error instanceof ApiError) || error.code !== "not_found") throw error })
    return { deleted }
  })

/** One person's fields as people.create takes them; on update every one is optional and a text field takes null to clear it. */
type PersonFields = {
  name: string; initials?: string; email?: string; phone?: string; role?: "owner" | "admin" | "tech"; truck?: string; jobberUserId?: string; calendarFeedUrl?: string | null
  workingDays?: string[]; capacityByKind?: Record<string, number>; seasonStart?: string; seasonEnd?: string; hoursStart?: string; hoursEnd?: string
}
type PersonChanges = { [K in keyof PersonFields]?: PersonFields[K] | null }
export const createPerson = async (input: PersonFields) => act((ctx) => nothing(callApi(ctx, peopleCreate, input)))
export const updatePerson = async (id: string, changes: PersonChanges) => act((ctx) => nothing(callApi(ctx, peopleUpdate, { id, ...changes })))
export const deactivatePerson = async (id: string) => act((ctx) => nothing(callApi(ctx, peopleDeactivate, { id })))

type AreaFields = { name: string; towns: string[]; springOrder?: number; fallOrder?: number }
export const createArea = async (input: AreaFields) => act((ctx) => nothing(callApi(ctx, areasCreate, input)))
export const updateArea = async (id: string, changes: Partial<AreaFields>) => act((ctx) => nothing(callApi(ctx, areasUpdate, { id, ...changes })))
export const deleteArea = async (id: string) => act((ctx) => nothing(callApi(ctx, areasDelete, { id })))

export const updateService = async (id: string, changes: Record<string, unknown>) => act((ctx) => nothing(callApi(ctx, servicesUpdate, { id, ...changes })))

// Keys and webhooks -------------------------------------------------------------------------------------------------

/** Makes a key and returns it once. The screen's five scope words fold into the API's `read`, `write` and `admin`. */
export const createApiKey = async (name: string, scopes: string[]) =>
  act(async (ctx) => {
    const made = await callApi(ctx, apiKeysCreate, { name, scopes: toApiScopes(scopes) })
    return { key: made.key }
  })

export const revokeApiKey = async (id: string) => act((ctx) => nothing(callApi(ctx, apiKeysRevoke, { id })))

export const createWebhook = async (url: string, events: string[]) =>
  act(async (ctx) => {
    const made = await callApi(ctx, webhooksCreate, { url, events })
    return { id: made.id, secret: made.secret }
  })
export const deleteWebhook = async (id: string) => act((ctx) => nothing(callApi(ctx, webhooksDelete, { id })))
export const testWebhook = async (id: string) =>
  act(async (ctx) => {
    const { delivered, status, error } = await callApi(ctx, webhooksTest, { id })
    return { delivered, status, error }
  })

// Customers ---------------------------------------------------------------------------------------------------------

/** A customer who asked by phone not to get marketing: appended as the newest consent record, source `admin`. */
export const recordMarketingOptOut = async (customerId: string, note = "Opted out by phone") =>
  act((ctx) => nothing(callApi(ctx, consentsRecord, { id: customerId, marketingOptIn: false, marketingChannels: [], source: "admin", note })))

/**
 * The Notes and history block's Add note: `events.note` as the signed-in person. A tech may add one on a record they see, and the answer is the note as a line of the story, so the block shows it before the page has refreshed.
 */
export const addNote = async (about: "customer" | "property" | "job" | "visit" | "quote" | "request", aboutId: string, text: string): Promise<ActionOutcome<TimelineLine>> =>
  act(async (ctx) => timelineOf([await callApi(ctx, eventsNote, { about, aboutId, text })], [], await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db }))[0]!, "tech")

// Home --------------------------------------------------------------------------------------------------------------

/**
 * The one button on a Needs action row. A declined card and an expiring card send the card update link and a visit
 * nobody marked complete is marked complete, an overdue invoice gets its reminder; every other row is a place to go, so the redirect is the answer: a visit to its
 * panel on Visits, a pass to its job on Jobs.
 */
export async function attentionAction(item: Attention): Promise<ActionOutcome | { ok: true; data: undefined; message: string }> {
  await requireAdmin()
  // A card that failed on a one-off job has no pass to send the link for: the row opens the visit, where the other ways to pay are.
  // A failed card is the customer's (one row per customer, pass or not): the link is the customer's own.
  if (item.kind === "charge-failed" && item.customerId && !item.passId) {
    const sent = await act((ctx) => callApi(ctx, customersSendCardUpdateLink, { id: item.customerId! }))
    return sent.ok ? { ok: true, data: undefined, message: "Card update link sent." } : sent
  }
  if ((item.kind === "charge-failed" || item.kind === "card-expiring" || item.kind === "no-card") && item.passId) {
    const sent = await act((ctx) => callApi(ctx, passesSendCardUpdateLink, { id: item.passId }))
    return sent.ok ? { ok: true, data: undefined, message: "Card update link sent." } : sent
  }
  if (item.kind === "jobs-failed" && item.queueIds?.length) {
    const ids = item.queueIds
    // the queue has no handler, so the API is not there to refuse a tech: the action does
    const retried = await act(async (ctx) => {
      adminOnly(ctx)
      return retryQueueTasks(ctx.db, ctx.organizationId, ids)
    })
    return retried.ok ? { ok: true, data: undefined, message: retried.data === 1 ? "Retrying that task." : `Retrying ${retried.data} tasks.` } : retried
  }
  if (item.kind === "not-closed" && item.visitId) {
    // Mark complete writes the done fact and nothing else, so it is the same for every visit: how it is paid is the next step, from the visit's panel or Home's Complete, unpaid row.
    const done = await act((ctx) => nothing(callApi(ctx, visitsMarkClosed, { id: item.visitId! })))
    return done.ok ? { ok: true, data: undefined, message: "Marked complete." } : done
  }
  // Card not charged: the row's button is the press. It charges the card on file for what is unpaid on that done visit, once; a decline says so and the customer already has the card link.
  if (item.kind === "charge-not-pressed" && item.visitId) {
    const charged = await chargeCard(item.visitId)
    return charged.ok ? { ok: true, data: undefined, message: "Charged. Receipt emailed." } : charged
  }
  // An overdue invoice: Remind sends the customer one reminder with the pay link (`invoices.remind`, which keys the message by invoice and day, so two presses in a day send one).
  if (item.kind === "overdue" && item.invoiceId) {
    const sent = await act((ctx) => nothing(callApi(ctx, invoicesRemind, { id: item.invoiceId! })))
    return sent.ok ? { ok: true, data: undefined, message: "Reminder sent." } : sent
  }
  // A new request and a decided quote are pages of their own.
  if (item.kind === "quote-request" && item.key) redirect(`/admin/requests/${encodeURIComponent(item.key)}`)
  if (item.kind === "quote-decided" && item.key) redirect(`/admin/quotes/${encodeURIComponent(item.key)}`)
  if (item.kind === "quote-deposit" && item.key) redirect(`/admin/quotes/${encodeURIComponent(item.key.split(":")[0]!)}`)
  // Texts are paused: the row is a notice, and Settings (Messages) is where it is explained.
  if (item.kind === "texts-paused" || (item.kind === "text-undelivered" && item.key === NUMBER_ROW_KEY)) redirect("/admin/settings")
  // A job that is complete and unpaid carries the visit that is unpaid in `visitId`, so it opens on Visits like any visit row, where the panel's Record the payment (or Send an invoice) asks how the money came.
  if (item.visitId) redirect(`/admin/schedule?visit=${encodeURIComponent(item.visitId)}`)
  if (item.passId) redirect(item.jobId ? jobUrl(item.jobId) : "/admin/jobs")
  // a row about a customer and nothing else (a text that was not delivered, with no visit) opens the customer
  if (item.customerId) redirect(customerUrl(item.customerId))
  redirect("/admin/schedule")
}

/** Dismiss on a Needs action row, or with `undo` its Undo. */
export async function dismissAttention(item: Attention, undo = false): Promise<ActionOutcome> {
  if (!item.key) return { ok: false, message: "That row cannot be dismissed." }
  return act((ctx) => nothing(callApi(ctx, alertsDismiss, { kind: item.kind, key: item.key!, ...(undo ? { undo: true } : {}) })))
}
