import "server-only"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { assertBookingOpen } from "@/lib/booking/server/flag"
import { bookingCatalogue } from "@/lib/booking/services"
import { catalogueOf } from "@/lib/catalogue/rows"
import { cleanEmail } from "@/lib/format/contact"
import { outOfAreaMessage, serviceability } from "@/lib/places"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import { Day } from "../shared"

// The three lookups the public endpoint adds beside the booking form's own calls (schedule.slots, schedule.hold, bookings.create). They are NOT in the API's registry
// (`src/api/v1/index.ts`): only the public endpoint reaches them, always through `callApi` as the anonymous `public` principal, and each one only reads. They show
// what the booking form shows (the catalogue, whether the six towns include a ZIP) and let the person who booked read their own booking back; none of them reveals anything about anyone else.

export const publicServices = defineHandler({
  name: "public.services",
  tech: "deny",
  method: "GET",
  path: "/public/services",
  scope: "read",
  checkout: true,
  summary: "The services the booking form offers, as it offers them: the key to send to the other calls, the name, the price as the form words it, how long a visit takes and what it includes. `how` is `book` (a day and exact time can be booked) or `request-quote` (the office answers; no day is booked). Prices and lengths are read from the same service rows the office edits.",
  input: z.object({}),
  output: z.object({
    data: z.array(z.object({
      service: z.string().describe("The service key to send as `service` to schedule.slots, schedule.hold and bookings.create."),
      name: z.string(),
      how: z.enum(["book", "request-quote"]),
      price: z.string().describe("As the booking form words it: \"$145\", \"$145 an hour\" (an hourly rate; hours and parts are added at the visit), \"From $145\" or \"Price set at the visit\"; empty for a quoted service."),
      needsZones: z.boolean().describe("The price and the visit's length depend on the zone count: send `zones` (1 to 16)."),
      minutes: z.number().int().nullable().describe("How long a visit takes, for the smallest yard; null for a quoted service."),
      length: z.string().nullable(),
      included: z.string().nullable(),
    })),
  }),
  async run(ctx) {
    assertBookingOpen(ctx)
    const rows = await ctx.db.select().from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.active, true)))
    const entries = bookingCatalogue(catalogueOf(rows))
    return {
      data: entries
        .filter((e) => e.kind !== "pass" && (e.online === "bookable" || e.online === "quote") && e.serviceKeys.length > 0)
        .map((e) => ({
          service: e.serviceKeys[0]!,
          name: e.name,
          how: e.online === "bookable" ? ("book" as const) : ("request-quote" as const),
          price: e.price,
          needsZones: Boolean(e.perZone),
          minutes: e.online === "bookable" ? (e.minutes ?? null) : null,
          length: e.length ?? null,
          included: e.included ?? null,
        })),
    }
  },
})

export const publicCheckAddress = defineHandler({
  name: "public.checkAddress",
  tech: "deny",
  method: "GET",
  path: "/public/check-address",
  scope: "read",
  checkout: true,
  summary: "Whether Trailhead serves a ZIP code (the service area's ZIP codes, Settings data; the ZIP decides) and which town it is. It looks at nothing but the ZIP: it never says whether anyone lives at an address or is a customer.",
  input: z.object({ zip: z.string().regex(/^\d{5}$/, "Five digits") }),
  output: z.object({ served: z.boolean(), town: z.string().nullable(), message: z.string() }),
  async run(ctx, input) {
    assertBookingOpen(ctx)
    const area = await loadServiceArea(ctx.db, ctx.organizationId)
    const where = serviceability({ town: "", state: "CO", zip: input.zip }, area)
    return where.ok ? { served: true, town: where.town, message: area.sentence } : { served: false, town: null, message: outOfAreaMessage(where, area) }
  },
})

export const publicBookingStatus = defineHandler({
  name: "public.bookingStatus",
  tech: "deny",
  method: "GET",
  path: "/public/booking-status",
  scope: "read",
  checkout: true,
  summary: "Where a booking stands, for the person who made it: send the `clientKey` the booking was made with and the email it was made for. A key with a different email, or a key that does not exist, answers the same not_found, so it cannot be used to find out who booked. Answers booked (with the day and exact time), cancelled or requested; nothing else about the customer or the property.",
  input: z.object({ clientKey: z.string().min(8).max(64), email: z.email() }),
  output: z.object({
    status: z.enum(["booked", "cancelled", "done", "requested"]),
    service: z.string(),
    day: Day.nullable(),
    start: z.string().nullable().describe("HH:MM, Mountain."),
    town: z.string().nullable(),
  }),
  async run(ctx, input) {
    assertBookingOpen(ctx)
    const email = cleanEmail(input.email)
    const [stored] = await ctx.db.select().from(s.idempotency).where(and(eq(s.idempotency.organizationId, ctx.organizationId), eq(s.idempotency.key, `booking:${input.clientKey}`)))
    const made = stored?.response as { status?: string; jobId?: string; requestId?: string } | null | undefined
    if (!made) throw notFound("Booking")
    if (made.status === "requested" && made.requestId) {
      const [req] = await ctx.db.select().from(s.request).where(and(eq(s.request.id, made.requestId), eq(s.request.organizationId, ctx.organizationId)))
      if (!req || cleanEmail(req.email ?? "") !== email) throw notFound("Booking")
      return { status: "requested" as const, service: req.serviceKey ?? "", day: null, start: null, town: req.town ?? null }
    }
    if (!made.jobId) throw notFound("Booking")
    const [job] = await ctx.db.select().from(s.job).where(and(eq(s.job.id, made.jobId), eq(s.job.organizationId, ctx.organizationId)))
    const [customer] = job ? await ctx.db.select().from(s.customer).where(eq(s.customer.id, job.customerId)) : []
    // The email must be the customer's on file: a booking made with another email at an address already held reads back only from the office, so the status can never be read by someone who is not that customer.
    if (!job || !customer || cleanEmail(customer.email ?? "") !== email) throw notFound("Booking")
    const [visit] = await ctx.db.select().from(s.visit).where(and(eq(s.visit.jobId, job.id), eq(s.visit.organizationId, ctx.organizationId))).limit(1)
    const [property] = await ctx.db.select({ town: s.property.town }).from(s.property).where(eq(s.property.id, job.propertyId))
    const [line] = await ctx.db.select({ name: s.lineItem.name }).from(s.lineItem).where(eq(s.lineItem.jobId, job.id)).limit(1)
    const status: "booked" | "cancelled" | "done" = job.cancelledAt || visit?.status === "cancelled" ? "cancelled" : visit?.status === "completed" ? "done" : "booked"
    return { status, service: line?.name ?? "", day: status === "cancelled" ? null : (visit?.scheduledOn ?? null), start: status === "cancelled" ? null : (visit?.startTime ?? null), town: property?.town ?? null }
  },
})

