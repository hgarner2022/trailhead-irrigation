import "server-only"
import { readAppUrl } from "@/lib/env"
import { queueCustomerCardLink } from "@/lib/pass/server/card-link"
import { getStripe } from "@/lib/stripe/client"
import { defineHandler } from "../../core/handler"
import { idInput, OK, okOutput } from "../shared"
import { assertSees } from "../visible"

export const customersSendCardUpdateLink = defineHandler({
  name: "customers.sendCardUpdateLink",
  tech: { refs: (i) => [["customer", i.id]] },
  method: "POST",
  path: "/customers/{id}/send-card-update-link",
  scope: "write",
  summary:
    "Email any customer a fresh link to add a card or update the one on file, with or without a Season Pass (a repair customer whose card failed, or who has none). The same Stripe setup page and the same email as `passes.sendCardUpdateLink`; the link is good for 24 hours and the card it saves is the customer's. Each call is its own message. Refused for a customer with no email address.",
  input: idInput,
  output: okOutput,
  async run(ctx, input) {
    assertSees(ctx, "customer", input.id)
    await queueCustomerCardLink(ctx.db, getStripe(), ctx.organizationId, input.id, readAppUrl())
    return OK
  },
})
