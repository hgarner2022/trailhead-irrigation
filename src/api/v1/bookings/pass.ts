import "server-only"
import { noticeFrom } from "@/api/v1/schedule/offers"
import { and, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { hashRequest, withIdempotency } from "../../core/idempotency"
import { assertBookingOpen } from "@/lib/booking/server/flag"
import { passPlanFor, preferenceOfDay, type PassPlan } from "@/lib/booking/pass-visits"
import { loadPassVisits } from "@/lib/catalogue/load"
import { customerHasCard } from "@/lib/customer/card"
import { readAppUrl } from "@/lib/env"
import { reportError } from "@/lib/sentry/report"
import { recordEvent, recordEventSafe, whoOf } from "@/lib/events/record"
import { cleanText } from "@/lib/format/contact"
import { linesOfVisit, visitPrice } from "@/lib/jobs/lines"
import { baseData, loadVisitFacts } from "@/lib/messaging/data"
import { dayBeforeIfRunPassed } from "@/lib/messaging/day-before"
import { messageChannel, queueMessage } from "@/lib/messaging/queue"
import { loadTaxRule } from "@/lib/money/tax-rule"
import { markPassActive, recordCheckoutSale } from "@/lib/pass/server/activate"
import { assertChosenDaysOpen, holdChosenDays } from "@/lib/pass/server/chosen-days"
import { makePassRows } from "@/lib/pass/server/rows"
import { customerOffers } from "@/lib/scheduling/customer-view"
import { lowestScore } from "@/lib/scheduling/offer"
import { SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { holderOf } from "@/lib/scheduling/server/holds"
import { loadOpenDays } from "@/lib/scheduling/server/offers"
import { streetPoint } from "@/lib/scheduling/server/street-point"
import { recommendedOf } from "@/lib/scheduling/recommended-record"
import { MAX_ZONES } from "@/lib/season-pass"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { getStripe } from "@/lib/stripe/client"
import { finishPurchase } from "../passes/finish"
import { addDays, Day, Id, Preference, Town, today } from "../shared"
import { StreetInput } from "../schedule/offers"
import { assertBookerRoom, claimOwnHolds, MATCHED_BY_EMAIL, readBookingCard, resolveBooker, writeBooker, type MadeRows } from "./booker"
import { BookingCard, BookingContact, BookingProperty } from "./schemas"

// A Season Pass bought in the booking form (Hannah, Dec 1 2026: one pass path). The booking form's own rules decide who it is for and how often it may be asked (booker.ts, shared with
// `bookings.create`); the pass's own modules make it (the rows every pass sale makes, the days held and scheduled, the sale claimed once, the consent, the onboarding task and the purchase
// confirmation). Which visits it holds and how each gets its day is `passPlanFor` on the season dates Settings holds (`loadSeasonTiming`): the browser sends what was picked, the server decides
// what the pass is.

const PassKind = z.enum(["turn-on", "inspection", "blowout"])
const Start = z.string().regex(/^\d{2}:\d{2}$/)

/** Why a pass cannot be made for this caller, in no words of its own: the screen shows its one generic line (with Ryan's number) for an `invalid` answer. */
const refused = (why: string, reason: string) => new ApiError("invalid", why, [{ path: "reason", message: reason }])

export const bookingPassInput = z.object({
  clientKey: z.string().min(8).max(64).describe("The booking's own name, made by the caller and kept for the whole booking: the same key as the slot holds and the card step, and a repeat call with it answers the pass already made."),
  zones: z.number().int().min(1).max(MAX_ZONES).describe("The yard's zone count: each visit is priced by it."),
  inspection: z.boolean().default(false).describe("The July inspection add-on."),
  property: BookingProperty,
  contact: BookingContact,
  reach: z.enum(["text", "email", "both"]).default("both").describe("How the customer wants to be reached."),
  mustBeHome: z.boolean().optional().describe("Someone needs to be home for the visits."),
  controller: z.string().trim().max(80).optional(),
  note: z.string().trim().max(1000).optional().describe("What the customer wants Ryan to know. Staff read it; the customer's account never shows it."),
  days: z
    .array(z.object({ kind: PassKind, day: Day, start: Start.describe("HH:MM, Mountain: one of the open start times for that day (`bookings.passDays`).") }))
    .max(3)
    .default([])
    .describe("The day and exact time picked for each visit whose window is open now or opens within the exact-day rule of Settings. Required for every such visit; a day sent for any other visit is not read."),
  preferences: z
    .object({ "turn-on": Preference.optional(), inspection: Preference.optional(), blowout: Preference.optional() })
    .default({})
    .describe("The timing preference of each visit that takes no day yet (recommended when left out). For a July buyer the turn-on's is next spring's, kept for the pass that carries on. A visit booked on a day keeps the part of its window that day falls in."),
  card: BookingCard.default({ choice: "none" }).describe("The finished setup session of `bookings.cardSession` for the same `clientKey`. A pass bought on the website needs it (the card is charged after each visit, never now); a customer who already has a card on file keeps that card."),
  consent: z.object({ termsAccepted: z.literal(true).describe("Required: the Season Pass terms were accepted. No marketing consent comes with a pass.") }),
})
export type BookingPassInput = z.infer<typeof bookingPassInput>

export const bookingPassOutput = z.object({
  id: Id.describe("The pass's job id."),
  jobId: Id,
  status: z.literal("reserved"),
  number: z.string().describe("TH-<season>-NNNN."),
  season: z.number().int(),
  zones: z.number().int(),
  address: z.object({ line1: z.string(), town: z.string() }),
  visits: z.array(z.object({ kind: PassKind, visitId: Id, day: Day.nullable(), start: z.string().nullable().describe("HH:MM, Mountain: the exact time, for a visit with a day."), preference: Preference.nullable(), price: z.number().int() })),
  price: z.number().int().describe("The season total, whole dollars."),
  card: z.object({ brand: z.string().nullable(), last4: z.string() }).nullable().describe("The card this booking saved; null when the card on file is kept or none was given."),
  reach: z.enum(["text", "email", "both"]),
})
export type BookingPassOutput = z.infer<typeof bookingPassOutput>

/** The plan for a buyer today, on the season dates and timing numbers Settings holds. */
async function planFor(ctx: Ctx, inspection: boolean): Promise<{ plan: PassPlan; timing: Awaited<ReturnType<typeof loadSeasonTiming>>; day: string }> {
  const day = today(ctx)
  const timing = await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })
  return { plan: passPlanFor(day, inspection, timing), timing, day }
}

/** Takes back a pass that could not be finished (a picked time lost a moment ago, a card step Stripe refused): nothing of it stays. */
async function takeBack(ctx: Ctx, jobId: string | null, made: MadeRows) {
  if (jobId) {
    const visits = await ctx.db.select({ id: s.visit.id }).from(s.visit).where(eq(s.visit.jobId, jobId))
    await ctx.db.delete(s.event).where(and(eq(s.event.organizationId, ctx.organizationId), eq(s.event.jobId, jobId)))
    if (visits.length) await ctx.db.delete(s.lineItem).where(inArray(s.lineItem.visitId, visits.map((v) => v.id)))
    await ctx.db.delete(s.lineItem).where(eq(s.lineItem.jobId, jobId))
    await ctx.db.delete(s.visit).where(eq(s.visit.jobId, jobId))
    await ctx.db.delete(s.job).where(eq(s.job.id, jobId))
  }
  if (made.propertyId) {
    await ctx.db.delete(s.queueItem).where(and(eq(s.queueItem.kind, "geocode"), eq(s.queueItem.key, made.propertyId)))
    await ctx.db.delete(s.property).where(eq(s.property.id, made.propertyId))
  }
  if (made.customerId) await ctx.db.delete(s.customer).where(eq(s.customer.id, made.customerId))
}

async function sell(ctx: Ctx, input: BookingPassInput): Promise<BookingPassOutput> {
  const org = ctx.organizationId
  const { plan, timing, day } = await planFor(ctx, input.inspection)
  const season = plan.season
  // Priced from the turn-on, inspection and blowout rows Settings edits, so the lines this sale writes are what the form showed.
  const catalogue = await loadPassVisits(org, { database: () => ctx.db })
  const onSale = plan.visits.flatMap((v) => catalogue.filter((c) => c.key === v.kind))
  if (onSale.length === 0) throw new ApiError("unprocessable", "No visits are on sale this season any more")

  // A visit whose window is open now (or opens within the days Settings says) takes the day and exact time picked; every other visit takes a preference and no day.
  const tomorrow = addDays(day, 1)
  const days = plan.visits.filter((v) => v.mode === "exact").map((v) => {
    const chosen = input.days.find((d) => d.kind === v.kind)
    if (!chosen) throw new ApiError("invalid", "Pick a day and a time", [{ path: "days", message: `A day and a start time are needed for the ${v.kind}` }])
    if (chosen.day < (v.opens > tomorrow ? v.opens : tomorrow) || chosen.day > v.closes) throw new ApiError("unprocessable", SLOT_REFUSAL)
    return { visit: v, chosen: { kind: v.kind, day: chosen.day, start: chosen.start } }
  })
  const preferenceOf = (kind: "turn-on" | "inspection" | "blowout") => {
    const exact = days.find((d) => d.visit.kind === kind)
    return exact ? preferenceOfDay(exact.visit, exact.chosen.day, timing) : (input.preferences[kind] ?? "recommended")
  }

  const booker = await resolveBooker(ctx, input)
  const { town, line1, trusted, stranger, matchedByEmail } = booker
  // A pass is an agreement that carries on and is paid by a card on file: it is made only for the person it belongs to. A different email at an address we know is pointed to Ryan.
  if (booker.emailDiffers) throw refused("The email differs from the one on file for this address", "email-differs")
  await assertBookerRoom(ctx, booker)
  if (booker.customer) {
    const [held] = await ctx.db
      .select({ id: s.job.id })
      .from(s.job)
      .where(and(eq(s.job.organizationId, org), eq(s.job.customerId, booker.customer.id), isNotNull(s.job.season), gte(s.job.season, season), isNotNull(s.job.soldOn), isNull(s.job.cancelledAt)))
      .limit(1)
    if (held) throw refused("This customer already holds a Season Pass for this season", "already-held")
  }

  await claimOwnHolds(ctx, input.clientKey)
  const card = await readBookingCard(input.card, input.clientKey)
  // The anonymous caller's own card is kept for a new customer, and for one on file who has none; a card already on file stays the card.
  const keepsOwnCard = stranger && Boolean(booker.customer && (customerHasCard(booker.customer) || booker.customer.stripeCustomerId))
  // The website always asks the card step of a pass: an email typed by an anonymous caller is no proof of who they are, so a card on file never stands in for it.
  if (booker.visitor && !card) throw refused("A Season Pass needs a card", "card-needed")

  // Every picked time is checked before anything is made; this caller's own hold on it does not count against it.
  const point = await streetPoint(ctx.db, org, { street: line1, town })
  const at = { point, zones: input.zones }
  const open = await assertChosenDaysOpen(ctx.db, org, ctx, days.map((d) => d.chosen), town, season, day, at)
  // what the calendar recommended for each visit (`bookings.passDays`: the days inside the visit's own dates), kept on its event
  const recommended = Object.fromEntries(days.map((d) => [d.visit.kind, recommendedOf((open[d.visit.kind] ?? []).filter((o) => o.day >= (d.visit.opens > tomorrow ? d.visit.opens : tomorrow) && o.day <= d.visit.closes))]))

  const made: MadeRows = { customerId: null, propertyId: null }
  let jobId: string | null = null
  const yard = { zones: input.zones, ...(input.mustBeHome !== undefined ? { mustBeHome: input.mustBeHome } : {}), ...(input.controller ? { controller: cleanText(input.controller) } : {}) }
  const who = whoOf(ctx)
  const stripe = card && !keepsOwnCard ? getStripe() : null
  let cust: Awaited<ReturnType<typeof writeBooker>>["cust"]
  let pass: Awaited<ReturnType<typeof makePassRows>>
  try {
    const written = await writeBooker(ctx, booker, yard, made, input.reach)
    cust = written.cust
    // The rows every pass sale makes, pending until the sale is claimed below; `site` is the source of every booking the form makes, so the form's hourly and daily limits count it.
    pass = await makePassRows(ctx.db, { organizationId: org, customerId: cust.id, propertyId: written.property.id, season, onSale, zones: input.zones, inspection: input.inspection, turnOnPreference: preferenceOf("turn-on"), blowoutPreference: preferenceOf("blowout"), inspectionPreference: preferenceOf("inspection"), status: "pending", source: "site", timing, now: ctx.now })
    jobId = pass.jobId
    // The picked times go on the visits as booked by the customer; one that was taken since the check above refuses the whole pass.
    await holdChosenDays(ctx.db, pass.jobId, days.map((d) => d.chosen), town, season, day, { caller: ctx, strict: true, ...at })
    if (card && stripe) {
      // Stripe first: a refusal there takes the pass back before anything about the customer's card has changed.
      await stripe.customers.update(card.customerId, { invoice_settings: { default_payment_method: card.paymentMethodId } })
      await ctx.db.update(s.customer).set({ stripeCustomerId: card.customerId, updatedAt: ctx.now }).where(eq(s.customer.id, cust.id))
    }
  } catch (error) {
    await takeBack(ctx, jobId, made)
    throw error
  }

  // Sold: claimed once, the card kept on the customer (never charged now), the sale and what the customer told us in the job's story.
  await markPassActive(ctx.db, pass, card && stripe ? card : null, ctx.now, who)
  const renewal = plan.renewal.find((v) => v.kind === "turn-on")
  await recordCheckoutSale(ctx.db, pass, ctx.now, who, { via: "booking", ...(renewal ? { renewalTurnOn: input.preferences["turn-on"] ?? "recommended" } : {}) })
  const named = (text: string, system: boolean) => recordEventSafe(ctx.db, { organizationId: org, about: "job", aboutId: pass.jobId, customerId: cust.id, jobId: pass.jobId, kind: "note", detail: system ? { text, system: true } : { text }, who, at: ctx.now })
  if (input.note) await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: pass.jobId, customerId: cust.id, jobId: pass.jobId, kind: "note", detail: { text: input.note }, who, at: ctx.now })
  if (matchedByEmail) await named(MATCHED_BY_EMAIL, true)
  if (card && !stripe) await named("A card was given and not kept: the customer already has a card on file.", true)

  // What every pass sale ends with: the held days become scheduled visits, the consent (the Season Pass terms, no marketing), the onboarding task (the Home row) and the purchase
  // confirmation with the office's email.
  await finishPurchase(ctx, pass, town, trusted ? { marketingOptIn: false, marketingChannels: [], source: "booking" } : undefined, {}, recommended)

  const visits = await ctx.db.select().from(s.visit).where(eq(s.visit.jobId, pass.jobId))
  // The pass is sold and confirmed. The date texts are extra; a failure there is reported and never refuses a pass that stands.
  try {
    // A visit with a day is also told by text, as a single booking's day is, when the customer asked for texts.
    if (input.reach !== "email" && cust.phone) {
      const origin = readAppUrl()
      const [fresh] = await ctx.db.select().from(s.customer).where(eq(s.customer.id, cust.id))
      // By email the date text would only repeat the purchase confirmation, so it goes only when it can go as a text.
      const byText = fresh && (await messageChannel(ctx.db, fresh, "date-set")) === "sms"
      for (const v of byText ? visits.filter((x) => x.scheduledOn && x.startTime) : []) {
        const facts = await loadVisitFacts(ctx.db, v.id, origin)
        if (facts && fresh) await queueMessage(ctx.db, { organizationId: org, customerId: cust.id, visitId: v.id, kind: "date-set", key: `${v.id}-${v.scheduledOn}`, data: { ...baseData(origin, fresh), visit: facts } })
      }
    }

    for (const v of visits) await dayBeforeIfRunPassed(ctx.db, v.id, ctx.now)
  } catch (error) {
    reportError(error, "bookings.createPass", { step: "date-texts" })
  }

  const lines = await ctx.db.select().from(s.lineItem).where(and(eq(s.lineItem.jobId, pass.jobId), isNull(s.lineItem.cancelledAt)))
  const rule = await loadTaxRule(ctx.db, org)
  const out = plan.visits.flatMap((p) => {
    const v = visits.find((x) => x.kind === p.kind)
    return v ? [{ kind: p.kind, visitId: v.id, day: v.scheduledOn, start: v.scheduledOn ? v.startTime : null, preference: v.preference, price: visitPrice(linesOfVisit(lines, v.id), rule) }] : []
  })
  return {
    id: pass.jobId,
    jobId: pass.jobId,
    status: "reserved" as const,
    number: pass.number,
    season,
    zones: input.zones,
    address: { line1, town },
    visits: out,
    price: out.reduce((sum, v) => sum + v.price, 0),
    card: card && stripe ? { brand: card.brand, last4: card.last4 } : null,
    reach: input.reach,
  }
}

export const bookingsCreatePass = defineHandler({
  name: "bookings.createPass",
  tech: "deny",
  method: "POST",
  path: "/bookings/pass",
  scope: "write",
  checkout: true,
  status: 201,
  summary:
    "Buy a Season Pass in the booking form. The pass holds the visits the pass rule gives for today on the season dates Settings holds (the turn-on and the blowout whose window has not closed, the July inspection when added). A visit whose window is open now, or opens within the days Settings says, takes the day and exact time picked from the open times (`bookings.passDays`; the caller's own hold from schedule.hold is used up) and is saved as chosen by the customer; every other visit takes a timing preference and no day. Makes the same rows every pass sale makes (the customer and property as a booking finds them: the address alone decides; the pass job with source site, its visits and lines), claims the sale once, keeps the card of the finished setup session on the customer (never charged now), records the Season Pass terms as consent with no marketing, and queues the onboarding task (the Home row), the purchase confirmation and the office's email, plus the date text for a visit with a day when the customer asked for texts. A repeat call with the same `clientKey` answers the pass already made. A time taken a moment ago is refused and nothing of the pass stays. The anonymous caller is held to the booking form's limits (a mail server for the email, three bookings per email and per address an hour, the site-wide caps) and needs a card; a different email at an address on file, and a customer who already holds the season's pass, are refused.",
  input: bookingPassInput,
  output: bookingPassOutput,
  async run(ctx, input) {
    assertBookingOpen(ctx)
    return withIdempotency(ctx.db, ctx.organizationId, ctx.principal.id, `booking:${input.clientKey}`, hashRequest("bookings.createPass", input), () => sell(ctx, input))
  },
})

export const bookingsPassDays = defineHandler({
  name: "bookings.passDays",
  tech: "deny",
  method: "GET",
  path: "/bookings/pass-days",
  scope: "read",
  checkout: true,
  summary:
    "The open days and exact start times for one visit of a Season Pass bought today, for the booking form's calendar: only for a visit the pass rule books on a day now (its window is open, or opens within the days Settings says), from the later of tomorrow and the day its window opens to the day it closes, by the one offer rule (the caller's own holds count as free). One list per day with one time marked `recommended`; never who is free or why. A visit that takes a preference answers no days.",
  input: z.object({ kind: PassKind, town: Town, zones: z.coerce.number().int().min(1).max(MAX_ZONES), street: StreetInput }),
  output: z.object({ season: z.number().int(), data: z.array(z.object({ day: Day, slots: z.array(z.object({ start: z.string(), end: z.string(), recommended: z.boolean() })) })) }),
  async run(ctx, input) {
    assertBookingOpen(ctx)
    // the July inspection is only ever asked about by a buyer who added it
    const { plan, day } = await planFor(ctx, input.kind === "inspection")
    const visit = plan.visits.find((v) => v.kind === input.kind && v.mode === "exact")
    if (!visit) return { season: plan.season, data: [] }
    const tomorrow = addDays(day, 1)
    const first = visit.opens > tomorrow ? visit.opens : tomorrow
    const point = await streetPoint(ctx.db, ctx.organizationId, { street: input.street, town: input.town })
    const { open } = await loadOpenDays(ctx.db, { organizationId: ctx.organizationId, kind: input.kind, town: input.town, point, zones: input.zones, season: plan.season, today: day, noticeFrom: noticeFrom(ctx), holder: holderOf(ctx), now: ctx.now }, 120)
    const inRange = open.filter((o) => o.day >= first && o.day <= visit.closes)
    const pick = lowestScore(inRange.flatMap((o) => o.slots.map((slot) => ({ day: o.day, slot }))))
    const data = customerOffers(inRange.map((o) => ({ day: o.day, slots: o.slots.map((x) => ({ start: x.start, end: x.end, recommended: pick?.day === o.day && pick.slot.start === x.start && pick.slot.personId === x.personId })) })))
    return { season: plan.season, data }
  },
})
