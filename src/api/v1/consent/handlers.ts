import "server-only"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { setEmailMarketing } from "@/lib/consent/email-marketing"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { whoOf } from "@/lib/events/record"
import { Id } from "../shared"
import { selfCustomerId } from "../portal/self"

// "Tips and offers by email" (docs/DATA_MODEL.md "Consent"): the customer's one marketing switch. Two doors, one writer (`setEmailMarketing`): the switch in the account's Details,
// called by the signed-in customer for themselves, and the Unsubscribe link in a marketing email, called by the visitor who opened that signed link for that one customer.

const Done = z.object({ emailOffers: z.boolean().describe("Whether tips and offers by email are on now.") })

export const consentSetEmailMarketing = defineHandler({
  name: "consent.setEmailMarketing",
  tech: "deny",
  method: "PATCH",
  path: "/me/consent/email-marketing",
  scope: "write",
  customerSelf: true,
  summary: "A signed-in customer turns tips and offers by email on or off for themselves (the switch in their account's Details). Appends one consent record (source account) and one consent event when the state changes; asking for the state they are already in writes nothing. Receipts and visit reminders are not affected, and neither are texts.",
  input: z.object({ on: z.boolean() }),
  output: Done,
  async run(ctx, input) {
    const customerId = selfCustomerId(ctx)
    if (!customerId) throw new ApiError("forbidden", "This call is for a signed-in customer's own account")
    await setEmailMarketing(ctx.db, { organizationId: ctx.organizationId, customerId, on: input.on, how: "account switch", who: whoOf(ctx), now: ctx.now })
    return { emailOffers: input.on }
  },
})

export const consentUnsubscribe = defineHandler({
  name: "consent.unsubscribe",
  tech: "deny",
  method: "POST",
  path: "/customers/{id}/unsubscribe",
  scope: "write",
  checkout: "own-unsubscribe",
  summary: "The Unsubscribe link of a marketing email: turns tips and offers by email off for the one customer whose signed link was opened. Appends one consent record (source account, note unsubscribe link) and one consent event; a second call writes nothing. Only the visitor of that link, only for that customer.",
  input: z.object({ id: Id }),
  output: Done,
  async run(ctx, input) {
    const [row] = await ctx.db.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.id, input.id), eq(s.customer.organizationId, ctx.organizationId)))
    if (!row) throw notFound("Customer")
    await setEmailMarketing(ctx.db, { organizationId: ctx.organizationId, customerId: row.id, on: false, how: "unsubscribe link", who: whoOf(ctx), now: ctx.now })
    return { emailOffers: false }
  },
})

/** The office's line on a marketing change: how the customer said it ("They asked me by phone. Wants the spring tips."). */
const OFFICE_NOTE_MAX = 300
/** Turning marketing on needs the customer's own yes, so the office says how they said it (the prototype's dialog hint). */
export const OWN_YES = "Marketing needs the customer's own yes."

export const customersSetEmailMarketing = defineHandler({
  name: "customers.setEmailMarketing",
  tech: "deny",
  method: "POST",
  path: "/customers/{id}/email-marketing",
  scope: "write",
  summary: "The office records a customer's answer about tips and offers by email (the Consent card of the customer's page): on only with a note of how the customer said yes, off at once. Appends one consent record (source admin, the note) and one consent event when the state changes; asking for the state the customer is already in writes nothing. Receipts, invoices and visit texts are not affected, and neither are texts or a STOP. A tech does not change what a customer agreed to.",
  input: z.object({ id: Id, on: z.boolean(), note: z.string().trim().max(OFFICE_NOTE_MAX, `A note can be ${OFFICE_NOTE_MAX} characters at most`).optional() }),
  output: Done,
  async run(ctx, input) {
    const [row] = await ctx.db.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.id, input.id), eq(s.customer.organizationId, ctx.organizationId)))
    if (!row) throw notFound("Customer")
    if (input.on && !input.note) throw new ApiError("invalid", OWN_YES, [{ path: "note", message: OWN_YES }])
    await setEmailMarketing(ctx.db, { organizationId: ctx.organizationId, customerId: row.id, on: input.on, how: "office", office: { ...(input.note ? { note: input.note } : {}) }, who: whoOf(ctx), now: ctx.now })
    return { emailOffers: input.on }
  },
})
