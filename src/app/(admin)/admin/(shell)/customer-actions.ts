"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { customersDelete } from "@/api/v1/customers/delete"
import { customersUpdate } from "@/api/v1/customers/handlers"
import { customersArchive, customersSetContactBy, customersSetDoNotService, customersUnarchive } from "@/api/v1/customers/standing"
import { customersSetEmailMarketing } from "@/api/v1/consent/handlers"
import { act, nothing, type ActionOutcome } from "./act"

/**
 * The customer page's Edit: the name, phone and email, through `customers.update` as the signed-in person (the API's own refusals are the answer, and a tech's is refused there).
 * The name is split at its first space: the first word is the first name, the rest the last. A phone left empty is left as it is.
 * The dialog's Do not service box is saved with them (`customers.setDoNotService`, which writes nothing when the mark and its reason are as they were).
 */
export const updateCustomerDetails = async (customerId: string, v: { name: string; phone: string; email: string; dns?: { reason?: string } }): Promise<ActionOutcome> => {
  const [firstName = "", ...rest] = v.name.trim().split(/\s+/)
  return act(async (ctx) => {
    await callApi(ctx, customersUpdate, {
      id: customerId,
      firstName,
      lastName: rest.join(" "),
      ...(v.phone.trim() ? { phone: v.phone.trim() } : {}),
      ...(v.email.trim() ? { email: v.email.trim() } : {}),
    })
    await callApi(ctx, customersSetDoNotService, { id: customerId, on: Boolean(v.dns), ...(v.dns?.reason ? { reason: v.dns.reason } : {}) })
    return undefined
  })
}

/** Archive customer, on the customer's page: `customers.archive` as the signed-in person. The API refuses it while a job is open, in the dialog's own words, and refuses a tech. */
export const archiveCustomer = async (customerId: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, customersArchive, { id: customerId })))

/** Delete customer, on the customer's page: `customers.delete` as the signed-in person. The API reads its rule again (a customer with nothing yet) and refuses a tech. */
export const deleteCustomer = async (customerId: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, customersDelete, { id: customerId })))

/** Unarchive, from the archived banner and the archive toast's Undo: `customers.unarchive`. */
export const unarchiveCustomer = async (customerId: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, customersUnarchive, { id: customerId })))

/** The Consent card's Contact by: `customers.setContactBy`. */
export const setCustomerContactBy = async (customerId: string, contactBy: "text" | "email" | "both"): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, customersSetContactBy, { id: customerId, contactBy })))

/** The Consent card's Tips and offers by email: the office records what the customer said (`customers.setEmailMarketing`): on with how they said yes, off at once. */
export const setCustomerEmailOffers = async (customerId: string, on: boolean, note?: string): Promise<ActionOutcome> =>
  act((ctx) => nothing(callApi(ctx, customersSetEmailMarketing, { id: customerId, on, ...(note ? { note } : {}) })))
