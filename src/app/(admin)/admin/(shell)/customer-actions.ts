"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { customersUpdate } from "@/api/v1/customers/handlers"
import { act, nothing, type ActionOutcome } from "./act"

/**
 * The customer page's Edit: the name, phone and email, through `customers.update` as the signed-in person (the API's own refusals are the answer, and a tech's is refused there).
 * The name is split at its first space: the first word is the first name, the rest the last. A phone left empty is left as it is.
 */
export const updateCustomerDetails = async (customerId: string, v: { name: string; phone: string; email: string }): Promise<ActionOutcome> => {
  const [firstName = "", ...rest] = v.name.trim().split(/\s+/)
  return act((ctx) =>
    nothing(
      callApi(ctx, customersUpdate, {
        id: customerId,
        firstName,
        lastName: rest.join(" "),
        ...(v.phone.trim() ? { phone: v.phone.trim() } : {}),
        ...(v.email.trim() ? { email: v.email.trim() } : {}),
      }),
    ),
  )
}
