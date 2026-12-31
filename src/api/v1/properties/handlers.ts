import "server-only"
import { and, eq, inArray, ne } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { cleanText } from "@/lib/format/contact"
import { changedFields } from "@/lib/events/diff"
import { recordEvent, whoOf } from "@/lib/events/record"
import { needsAddress } from "@/lib/admin/address-needed"
import { enqueueGeocode } from "@/lib/geocode"
import { ApiError, notFound } from "../../core/errors"
import type { Ctx } from "../../core/context"
import { defineHandler } from "../../core/handler"
import { cleanYard, getCustomerRow, propertyOut } from "../customers/handlers"
import { PropertyOut, propertyInput, yardFields } from "../customers/schemas"
import { Id, Town } from "../shared"
import { propertiesAt } from "../bookings/booker"
import { canSee, isTech } from "../visible"

type PropertyRow = typeof s.property.$inferSelect

/** An address is the office's to write: a tech is refused, and so is an address that is not one or that this customer already has as another property (`id` is the one being corrected). */
async function assertAddress(ctx: Ctx, row: { customerId: string; id?: string }, to: Pick<PropertyRow, "address" | "town">): Promise<void> {
  if (isTech(ctx)) throw new ApiError("forbidden", "Only the office can change an address")
  if (needsAddress(to.address)) throw new ApiError("invalid", "Give the street address", [{ path: "address", message: "An address is needed" }])
  const own = (await propertiesAt(ctx, to.address, to.town)).find((p) => p.customerId === row.customerId && p.id !== row.id)
  if (own) throw new ApiError("conflict", "This customer already has that address.", [{ path: "address", message: "This customer already has that address." }])
}

export const propertiesCreate = defineHandler({
  name: "properties.create",
  tech: "deny",
  method: "POST",
  path: "/properties",
  scope: "write",
  status: 201,
  summary: "Add a property to a customer who has another home, or who moved: the address, the city and what is known about the yard. Their other properties and the work done there stay as they are. An address this customer already has is refused.",
  input: propertyInput.extend({ customerId: Id }),
  output: PropertyOut,
  async run(ctx, { customerId, address, town, ...yard }) {
    await getCustomerRow(ctx, customerId)
    const at = { address: cleanText(address), town }
    await assertAddress(ctx, { customerId }, at)
    const facts = cleanYard(yard)
    const [made] = await ctx.db.insert(s.property).values({ organizationId: ctx.organizationId, customerId, ...at, ...facts }).returning()
    await enqueueGeocode(ctx.db, ctx.organizationId, made!.id, ctx.now)
    await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "property", aboutId: made!.id, customerId, kind: "property.added", detail: { address: `${at.address}, ${at.town}` }, who: whoOf(ctx), at: ctx.now })
    return propertyOut(ctx, made!)
  },
})

export const propertiesUpdate = defineHandler({
  name: "properties.update",
  tech: { refs: (i) => [["property", i.id]] },
  method: "PATCH",
  path: "/properties/{id}",
  scope: "write",
  summary: "Change what is true about a yard: zones, controller, backflow, gate code, must be home, access note, on-site contact and notes. A field left out stays; an empty text clears it. `address` and `town` correct where the property is (the office only): its map point is looked up again.",
  input: z.object({ id: Id, ...yardFields, address: z.string().trim().min(3).max(200).optional().describe("The street address, corrected. Only the office."), town: Town.optional() }),
  output: PropertyOut,
  async run(ctx, { id, address, town, ...changes }) {
    const where = and(eq(s.property.id, id), eq(s.property.organizationId, ctx.organizationId))
    const [row] = await ctx.db.select().from(s.property).where(where)
    if (!row || !canSee(ctx, "property", row.id)) throw notFound("Property")
    const to = { address: address === undefined ? row.address : cleanText(address), town: town ?? row.town }
    const moved = to.address !== row.address || to.town !== row.town
    if (moved) await assertAddress(ctx, row, to)
    // the old address's point goes with it, so nothing is drawn or driven to the wrong house while the new one is looked up
    const set = { ...cleanYard(changes), ...(moved ? { ...to, lat: null, lng: null, geocodedAt: null } : {}) }
    if (!Object.keys(set).length) return propertyOut(ctx, row)
    const [updated] = await ctx.db.update(s.property).set({ ...set, updatedAt: ctx.now }).where(where).returning()
    if (moved) await enqueueGeocode(ctx.db, ctx.organizationId, id, ctx.now, { again: true })
    const changed = changedFields(row, { ...cleanYard(changes), ...(moved ? to : {}) })
    if (Object.keys(changed).length) await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "property", aboutId: id, customerId: row.customerId, kind: "property.edited", detail: { changed, ...(moved ? { address: { from: needsAddress(row.address) ? null : `${row.address}, ${row.town}`, to: `${to.address}, ${to.town}` } } : {}) }, who: whoOf(ctx), at: ctx.now })
    return propertyOut(ctx, updated!)
  },
})

/** Who else is at an address the office is about to save: asked while it is typed, and only a warning (two customers can share a house). A POST, so no address is in a URL. */
export const propertiesAtAddress = defineHandler({
  name: "properties.atAddress",
  tech: "deny",
  method: "POST",
  path: "/properties/at-address",
  scope: "read",
  summary: "The other customer already at a street address in a city, by name, or null. Give the `propertyId` being corrected, or the `customerId` a property is being added to: that customer is left out.",
  input: z.object({ propertyId: Id.optional(), customerId: Id.optional(), address: z.string().trim().min(3).max(200), town: Town }),
  output: z.object({ customer: z.object({ id: z.string(), name: z.string() }).nullable() }),
  async run(ctx, { propertyId, customerId, address, town }) {
    if (!propertyId === !customerId) throw new ApiError("invalid", "Give a propertyId or a customerId")
    const [row] = customerId ? [{ customerId: (await getCustomerRow(ctx, customerId)).id }] : await ctx.db.select({ customerId: s.property.customerId }).from(s.property).where(and(eq(s.property.id, propertyId!), eq(s.property.organizationId, ctx.organizationId)))
    if (!row) throw notFound("Property")
    const ids = (await propertiesAt(ctx, address, town)).map((p) => p.customerId)
    if (!ids.length) return { customer: null }
    const [other] = await ctx.db
      .select({ id: s.customer.id, firstName: s.customer.firstName, lastName: s.customer.lastName })
      .from(s.customer)
      .where(and(eq(s.customer.organizationId, ctx.organizationId), inArray(s.customer.id, ids), ne(s.customer.id, row.customerId)))
      .limit(1)
    return { customer: other ? { id: other.id, name: [other.firstName, other.lastName].filter(Boolean).join(" ") } : null }
  },
})
