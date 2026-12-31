import { z } from "zod"
import type { Ctx } from "../../core/context"
import { Day, Id, mountainDay } from "../shared"

/** The street a new booking is for, as words: the server finds its point (`streetPoint`). Left out, or not found, the town centre stands in. */
export const StreetInput = z.string().trim().max(200).optional().describe("The street address the visit is for, e.g. `480 Briggs St`, in the city given. Times are then worked out from that address. Optional; give the same street everywhere a time is offered, held or booked (`bookings.create` reads it from `property.address`).")

/** One open start time on an offered day, with the person it belongs to. The office reads all of it; a customer reads `CustomerOfferOut` instead. */
export const OfferSlotOut = z.object({
  start: z.string().describe("HH:MM, Mountain, on the kind's step (the half hour unless saved otherwise; a blowout every 15 minutes)."),
  end: z.string().describe("HH:MM: start plus the service's minutes."),
  personId: Id,
  personName: z.string(),
  added: z.number().describe("Minutes of drive this start adds to the person's day."),
  score: z.number().describe("The one score of the scheduler design, 2.2: lower is better."),
  recommended: z.boolean().describe("Exactly one start across the offered days is the engine's pick: the lowest score (ties: earlier day, earlier start, lower person id)."),
  label: z.string().nullable().describe("\"Next to another Erie visit.\" or \"Close to another visit.\"; never a name or an address."),
})

/** One offered day from the offer rule (docs/plans/2026-11-18-scheduling-engine-design.md, section 4). */
export const OfferOut = z.object({
  day: Day,
  label: z.string().nullable().describe("\"We're already in Erie that day.\", \"We're close by that day.\", \"Soonest open day.\", or \"Soonest we can come.\" for a repair's first."),
  tier: z.union([z.literal(0), z.literal(1), z.literal(2)]).describe("0: stops in the customer's city that day; 1: a stop within ten minutes' drive; 2: any open day."),
  best: z.boolean().describe("The day that holds the recommended start."),
  same: z.number().int().describe("Stops already on the day in the customer's city."),
  near: z.number().nullable().describe("Drive minutes to the nearest stop that day; null when there are none."),
  slots: z.array(OfferSlotOut).describe("The day's open start times, lowest score first."),
})
export type OfferOut = z.infer<typeof OfferOut>

/**
 * What a customer, a signed one-visit link or the public checkout reads (scheduler design 5.2): the day and its open start times, one marked `recommended`.
 * Nothing about why: no label, tier, same or near count, added minutes, score, person, neighbour or town.
 */
export const CustomerOfferOut = z.object({
  day: Day,
  slots: z.array(z.object({ start: z.string().describe("HH:MM, Mountain, on the kind's step."), end: z.string().describe("HH:MM: start plus the service's minutes."), recommended: z.boolean().describe("The one time the engine suggests; the customer still taps.") })),
})
export type CustomerOfferOut = z.infer<typeof CustomerOfferOut>

/** The office's full offer, or the customer's day, times and mark: which one a caller gets follows who they are (`readsWhy`). */
export const AnyOfferOut = z.union([OfferOut, CustomerOfferOut])

/** Whether the caller may read why a time is offered: the office and keys do; a customer, a one-visit link and the anonymous checkout never do. */
export const readsWhy = (ctx: Pick<Ctx, "principal">): boolean => ctx.principal.kind === "api-key" || (ctx.principal.kind === "person" && ctx.principal.type === "admin")

/** The day the notice a customer's booking needs is counted from: today for a customer, a one-visit link and the anonymous booking form or checkout; null for the office and keys, who are never held to it. */
export const noticeFrom = (ctx: Pick<Ctx, "principal" | "now">): string | null => (readsWhy(ctx) ? null : mountainDay(ctx.now))
