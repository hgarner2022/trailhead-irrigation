import "server-only"
import { withoutBand } from "@/lib/jobs/lines"
import { splitTypedAddress } from "@/lib/places/typed-address"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import { and, eq, gt } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { normalizeStreet } from "@/lib/booking/known-address"
import { cleanEmail, cleanName, cleanText, normalizePhone } from "@/lib/format/contact"
import { emailDomainReachable } from "@/lib/pass/server/create"
import { loadBookingLimits } from "@/lib/settings/server/booking-limits"
import { whoOf } from "@/lib/events/record"
import { assertPublicRequestRoom } from "../../core/public-caps"
import { emitEvent } from "../webhooks/deliver"
import { alertRequest } from "./alert"
import type { RequestCreateInput } from "./schemas"

const addressOf = (r: { street: string | null; zip: string | null }) => (r.street?.trim() ? `${normalizeStreet(r.street)}|${r.zip ?? ""}` : null)

/**
 * The one writer of a request, under `requests.create`, the contact form and the booking handler: it keeps what the person sent, makes no customer, no job and no schedule item, writes
 * the `request.received` event and puts one row on Home and one email to the owners and admins. Nothing is sent to the person (Hannah, Dec 8 2026). The anonymous caller is also held to a
 * mail server for the email and to three requests per email and three per address in an hour.
 */
export async function createRequest(ctx: Ctx, input: RequestCreateInput) {
  const org = ctx.organizationId
  const email = input.email ? cleanEmail(input.email) : null
  const phone = input.phone ? (normalizePhone(input.phone) ?? cleanText(input.phone)) : null
  if (!email && !phone) throw new ApiError("invalid", "Give a phone or an email", [{ path: "phone", message: "A phone or an email is needed" }])
  const visitor = ctx.principal.kind === "public"
  if (visitor && email && !(await emailDomainReachable(email))) throw new ApiError("unprocessable", "We can't find that email's mail server. Check the spelling.", [{ path: "reason", message: "email-unreachable" }])

  let serviceKey: string | null = null
  let serviceName = input.serviceName ? cleanText(input.serviceName) : null
  if (input.serviceKey) {
    const [service] = await ctx.db.select({ key: s.service.key, name: s.service.name, active: s.service.active }).from(s.service).where(and(eq(s.service.organizationId, org), eq(s.service.key, input.serviceKey)))
    if (!service || !service.active) throw new ApiError("invalid", "That service is not offered", [{ path: "serviceKey", message: "No active service has that key" }])
    serviceKey = service.key
    serviceName = withoutBand(service.name)
  }

  // One box for the whole address (the website contact form): its town and ZIP are read out of it, so the yard is not put in the wrong town later.
  const read = input.street && !input.town && !input.zip ? splitTypedAddress(cleanText(input.street), await loadServiceArea(ctx.db, org)) : null
  const street = read ? read.street : input.street ? cleanText(input.street) : null
  const zip = read?.zip ?? input.zip ?? null
  const town = read?.town ?? (input.town ? cleanText(input.town) : null)
  if (visitor) {
    await assertPublicRequestRoom(ctx)
    const limits = await loadBookingLimits(ctx.db, org)
    const recent = await ctx.db
      .select({ email: s.request.email, street: s.request.street, zip: s.request.zip })
      .from(s.request)
      .where(and(eq(s.request.organizationId, org), gt(s.request.receivedAt, new Date(ctx.now.getTime() - 3_600_000))))
    if (email && recent.filter((r) => r.email === email).length >= limits.requestsPerEmailPerHour) throw new ApiError("rate_limited", "Too many requests from this email in the last hour. Try again later or call us.", [{ path: "reason", message: "too-many" }])
    const here = addressOf({ street, zip })
    if (here && recent.filter((r) => addressOf(r) === here).length >= limits.requestsPerAddressPerHour) throw new ApiError("rate_limited", "Too many requests for this address in the last hour. Try again later or call us.", [{ path: "reason", message: "too-many" }])
  }

  const [row] = await ctx.db
    .insert(s.request)
    .values({
      organizationId: org, firstName: cleanName(input.firstName), lastName: input.lastName ? cleanName(input.lastName) : null, phone, email, contact: input.contact,
      street, town, zip, serviceKey, serviceName, words: input.words ?? null, source: input.source, receivedAt: ctx.now,
    })
    .returning()
  await emitEvent(ctx.db, org, "request.received", { requestId: row!.id, source: row!.source }, { about: "request", aboutId: row!.id, who: whoOf(ctx), at: ctx.now, detail: { source: row!.source, service: serviceName } })
  await alertRequest(ctx, row!)
  return row!
}
