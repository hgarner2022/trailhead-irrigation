import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import { customerStreet } from "@/lib/admin/address-needed"
import { readAppUrl } from "@/lib/env"
import { customerHasCard } from "@/lib/customer/card"
import { cleanText } from "@/lib/format/contact"
import { enqueueGeocode } from "@/lib/geocode"
import { currentSeason } from "@/lib/pass/season"
import { recordEvent, whoOf } from "@/lib/events/record"
import { holdOfficeDays } from "@/lib/pass/server/chosen-days"
import { passHeldAt } from "@/lib/pass/server/held"
import { makePassRows } from "@/lib/pass/server/rows"
import { visitsOnSale } from "@/lib/season-pass"
import { loadPassVisits } from "@/lib/catalogue/load"
import { createCardUpdateSession } from "@/lib/stripe/card-update"
import { getStripe } from "@/lib/stripe/client"
import { ensureStripeCustomer } from "@/lib/stripe/customer"
import { ApiError, notFound } from "../../core/errors"
import { emitEvent } from "../webhooks/deliver"
import { defineHandler } from "../../core/handler"
import { cleanContact } from "../customers/handlers"
import { today } from "../shared"
import { finishPurchase, tellTomorrow } from "./finish"
import { loadPass, passDetail, recordChange } from "./queries"
import { admitCreated, canSee, isTech, ownPersonId, ownProperties } from "../visible"
import { propertiesOfCustomer } from "../properties/queries"
import { PassDetail, passSellInput } from "./schemas"

export const passesSell = defineHandler({
  name: "passes.sell",
  tech: { refs: (i) => [["customer", i.customerId], ["property", i.propertyId]] },
  method: "POST",
  path: "/passes/sell",
  scope: "write",
  status: 201,
  summary:
    "Sell a Season Pass from the office, by phone or at the door: the same rows a website sale makes (the job with source office, the pass active from the start, its two or three visits, the consent with source admin, the pass-onboard task and the purchase confirmation), with no card step. Give an existing customer or a new one; email is required, since the confirmation goes by email. Each day given goes through the same rules as a move (a day not open goes to the next open one, recorded as day-filled). `paysBy` card-link puts a link to add the card in the confirmation; at-visit leaves the pass with no card, and Done asks how each visit was paid.",
  input: passSellInput,
  output: PassDetail,
  async run(ctx, input) {
    if (!input.customerId === !input.newCustomer) throw new ApiError("invalid", "Choose an existing customer or add a new one", [{ path: "customerId", message: "Give a customer or a newCustomer, not both" }])
    const org = ctx.organizationId
    const day = today(ctx)
    const timing = await loadSeasonTiming(org, { database: () => ctx.db })
    const onSale = visitsOnSale(input.inspection, day, await loadPassVisits(ctx.organizationId, { database: () => ctx.db }), timing)
    if (onSale.length === 0) throw new ApiError("unprocessable", "No visits are on sale this season any more")
    const season = currentSeason(day, timing)

    let customer: typeof s.customer.$inferSelect
    let property: typeof s.property.$inferSelect
    if (input.newCustomer) {
      const { property: address, accessNote: note, ...fields } = input.newCustomer
      ;[customer] = (await ctx.db.insert(s.customer).values({ organizationId: org, ...fields, ...cleanContact(fields), leadSource: "office" }).returning()) as [typeof s.customer.$inferSelect]
      ;[property] = (await ctx.db.insert(s.property).values({ organizationId: org, customerId: customer.id, address: cleanText(address.address), town: address.town, zones: input.zones, accessNote: note ? cleanText(note) : null }).returning()) as [typeof s.property.$inferSelect]
      await enqueueGeocode(ctx.db, org, property.id, ctx.now)
    } else {
      const [known] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.id, input.customerId!), eq(s.customer.organizationId, org)))
      if (!known || !canSee(ctx, "customer", known.id)) throw notFound("Customer")
      customer = known
      if (input.paysBy === "at-visit" && customerHasCard(customer)) throw new ApiError("unprocessable", "This customer has a card on file; it is charged after each visit")
      if (!customer.email) {
        if (!input.email) throw new ApiError("invalid", "This customer has no email on file. Add one: the confirmation and the pass card go by email", [{ path: "email", message: "An email is needed" }])
        ;[customer] = (await ctx.db.update(s.customer).set({ ...cleanContact({ email: input.email }), updatedAt: ctx.now }).where(eq(s.customer.id, known.id)).returning()) as [typeof s.customer.$inferSelect]
      }
      const everyProp = await propertiesOfCustomer(ctx, customer.id)
      // a tech sells only for a yard they already see: never the customer's other properties, whose zone count this call would overwrite
      const props = ownProperties(ctx, everyProp)
      const found = input.propertyId ? props.find((p) => p.id === input.propertyId) : props[0]
      if (!found && everyProp.length && isTech(ctx)) throw notFound("Property")
      if (!found) throw new ApiError("unprocessable", "This customer has no address on file; add one first")
      property = found
    }
    // One pass per home per season: another home of the same customer may have its own. A website checkout nobody finished holds nothing.
    const held = await passHeldAt(ctx.db, { organizationId: org, propertyId: property.id, season }, { soldOnly: true })
    const street = customerStreet(property.address)
    if (held) throw new ApiError("unprocessable", `${customer.firstName} already holds the ${season} Season Pass, ${held.number}${street ? `, at ${street}` : ""}`)
    // The zone count just sold is what the yard has (written only once the sale is going through); the access note stays as the office last wrote it.
    if (property.zones !== input.zones) [property] = (await ctx.db.update(s.property).set({ zones: input.zones, updatedAt: ctx.now }).where(eq(s.property.id, property.id)).returning()) as [typeof s.property.$inferSelect]

    // Sold today: the job's `sold_on` is set with the rows, and the access note the office typed is already on the new property.
    const pass = await makePassRows(ctx.db, { organizationId: org, customerId: customer.id, propertyId: property.id, season, onSale, zones: input.zones, inspection: input.inspection, status: "active", source: "office", timing, now: ctx.now })
    // a tech sees the pass they have just sold, with its customer and property (the `job.sold` event below says so from the next call on)
    admitCreated(ctx, { jobId: pass.jobId, customerId: customer.id, propertyId: property.id })
    const heldDays = await holdOfficeDays(ctx.db, pass.jobId, input.days, property.town, season, day, isTech(ctx) ? ownPersonId(ctx) : undefined)
    await emitEvent(ctx.db, org, "pass.bought", { passId: pass.id, number: pass.number })
    await recordChange(ctx, { customerId: customer.id, jobId: pass.id, kind: "sold", detail: { source: "office", name: "Season Pass", passNumber: pass.number, paysBy: input.paysBy, days: heldDays } })
    if (input.notes) await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: pass.jobId, customerId: customer.id, jobId: pass.jobId, kind: "note", detail: { text: input.notes }, who: whoOf(ctx), at: ctx.now })

    // Card on file: the confirmation carries the same link "Send card link" sends, on a Stripe customer made now when the person has none.
    let cardUpdateUrl: string | null = null
    // A customer who already has a card is charged on it; the link only goes to one who has none.
    if (input.paysBy === "card-link" && !customerHasCard(customer)) {
      const stripe = getStripe()
      const stripeCustomerId = await ensureStripeCustomer(ctx.db, stripe, customer.id, ctx.now)
      cardUpdateUrl = (await createCardUpdateSession(stripe, { passId: pass.id, customerId: stripeCustomerId, origin: readAppUrl() })).url
    }
    // The terms were read to the customer; nothing about marketing was asked, so none is recorded.
    await finishPurchase(ctx, pass, property.town, { marketingOptIn: false, marketingChannels: [], source: "admin" }, { cardUpdateUrl })
    await tellTomorrow(ctx, pass.jobId)
    return passDetail(ctx, await loadPass(ctx, pass.id))
  },
})
