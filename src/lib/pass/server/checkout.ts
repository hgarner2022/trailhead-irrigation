import "server-only"
import { createHash } from "node:crypto"
import { eq } from "drizzle-orm"
import type Stripe from "stripe"
import type { z } from "zod"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { passesActivate, passesConsent, passesCreate } from "@/api/v1/passes/handlers"
import { scheduleHold, scheduleOfferDays } from "@/api/v1/schedule/handlers"
import { consentForApi } from "@/lib/consent/given"
import { visitsOnSale } from "@/lib/season-pass"
import type { PassDetail } from "@/api/v1/passes/schemas"
import * as s from "@/db/schema"
import type { PersonPrincipal } from "@/lib/auth/types"
import { mayRenew } from "./renewal"
import { resolvePassJobAnywhere } from "./resolve"
import type { DayKind, DayOffer } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-days"
import type { BeginResult, HoldQuery, OfferQuery, RenewalPrefill, CheckoutConsent, CheckoutProblem, CheckoutSubmission, FinishResult } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-submit"
import { instantOf } from "@/lib/admin/shape"
import type { Pass, Town } from "@/lib/admin/types"
import { SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { createSetupSession } from "@/lib/stripe/checkout"

/** The Stripe session lasts 30 minutes; the pending pass is swept after 60. */
// Stripe refuses a session that expires sooner than 30 minutes after IT receives the request. The expiry and the
// idempotency key are both taken from the same ten-minute bucket of the clock, so a customer who presses Continue three
// times inside that bucket sends Stripe the identical request three times and gets the one session back each time
// (Stripe requires identical parameters under one key), and the expiry is never under 35 minutes out.
const BUCKET_MS = 10 * 60 * 1000

/** A short stable digest of a string, for idempotency keys. */
const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 12)
const SESSION_MINUTES = 45

export interface CheckoutDeps {
  /** a context for the public checkout principal; `passId` is the pass `passes.activate` may touch */
  ctx: (passId?: string, renewPassId?: string) => Promise<Ctx>
  stripe: () => Stripe
}

/** The one line said wherever a submission arrives without the terms agreed (the screen always sends them at Continue). */
export const TERMS_MESSAGE = "Accept the terms to continue."

const FINISH_UNAVAILABLE = "Your card was saved, but we couldn't finish setting up the pass. Nothing was charged. Press Try again, or call us and we'll finish it for you."

const MESSAGE: Record<CheckoutProblem, string> = {
  "out-of-area": "We work in Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield.",
  "email-unreachable": "We can't find that email's mail server. Check the spelling.",
  "slow-down": "That was a lot of requests at once. Wait a minute and try again.",
  "too-many": "We've started a few passes for that email this hour. Try again in an hour. Text or call Ryan at (970) 692-7270.",
  invalid: "One of your answers didn't save. Go back a step and check each one.",
  unavailable: "We couldn't open the card form. We haven't charged you. Try again.",
  expired: "That card form timed out. We haven't charged you. Press Try again for a fresh one.",
  // the app's existing sentence for a time that is gone (also what the booking form says)
  "slot-taken": SLOT_REFUSAL,
}

/** A refusal the customer caused needs no log; anything else (Stripe, the database) is written to the function log with the checkout step and the pass, so the deploy's logs say where and for whom. */
export function logCheckoutFailure(action: string, step: "contact" | "card", passId: string | undefined, error: unknown): void {
  if (error instanceof ApiError && (error.code === "invalid" || error.code === "unprocessable" || error.code === "rate_limited")) return
  console.error(`${action} failed at the ${step} step (pass ${passId ?? "not made yet"}):`, error instanceof Error ? `${error.name}: ${error.message}` : String(error))
}

/** The reason an API refusal carries (`issues[0]` with path `reason`), as a problem the screen can word; anything else is `unavailable`. */
export function problemOf(error: unknown): { problem: CheckoutProblem; message: string } {
  if (error instanceof ApiError) {
    const reason = error.issues?.find((i) => i.path === "reason")?.message
    if (reason === "out-of-area" || reason === "email-unreachable" || reason === "too-many") return { problem: reason, message: MESSAGE[reason] }
    if (reason === "slow-down") return { problem: "slow-down", message: MESSAGE["slow-down"] }
    if (error.code === "unprocessable" && error.message === SLOT_REFUSAL) return { problem: "slot-taken", message: SLOT_REFUSAL }
    if (error.code === "invalid" || error.code === "unprocessable") return { problem: "invalid", message: error.code === "unprocessable" ? error.message : MESSAGE.invalid }
  }
  return { problem: "unavailable", message: MESSAGE.unavailable }
}

/** One offered day with the engine's suggested start (`recommended`, null when the day holds none): the screen can mark that time. The person is empty for a customer, who is never told who is free. */
export type OfferedDay = DayOffer & { recommended: string | null }

/** A chosen day with no person (a customer is not told who is free) leaves the person out, so the open slot at that start names its own. */
const withPersonOrNone = <D extends { personId?: string }>(days: readonly D[]): D[] => days.map(({ personId, ...d }) => ({ ...d, ...(personId ? { personId } : {}) }) as D)

/** The create call: the checkout's answers as `passes.create` takes them. */
function createInput(f: CheckoutSubmission, passId?: string) {
  return {
    ...(passId ? { passId } : {}),
    customer: { firstName: f.firstName, lastName: f.lastName, email: f.email, phone: f.phone },
    property: { address: f.address.line1, town: f.town as Town, state: f.address.state, zip: f.address.zip },
    zones: f.zones,
    inspection: f.inspection,
    turnOnPreference: f.turnOnPreference,
    blowoutPreference: f.blowoutPreference,
    days: withPersonOrNone(f.days),
    needsCustomerHome: f.needsCustomerHome,
    ...(f.accessNote ? { accessNote: f.accessNote } : {}),
  }
}

/**
 * Leaving the contact step: the pending pass (made, or updated when the customer went back), then the embedded card form's
 * Stripe session in setup mode. Nothing is charged. A refusal comes back as a problem for the screen, never a throw.
 */
export async function beginCheckoutWith(deps: CheckoutDeps, f: CheckoutSubmission, passId?: string): Promise<BeginResult> {
  let known = passId
  try {
    // The terms were accepted at the end of the contact step; without them no pending pass is made.
    if (!f.consent.termsAccepted) return { ok: false, problem: "invalid", message: TERMS_MESSAGE }
    const ctx = await deps.ctx()
    const pass = await callApi(ctx, passesCreate, createInput(f, passId))
    known = pass.id
    // The snapshot goes on the pending pass now, so an activation Stripe's webhook gets to first (the tab closed after the card was saved) records the same consent.
    await recordConsentWith(deps, pass.id, f.consent)
    const [customer] = await ctx.db.select({ stripeCustomerId: s.customer.stripeCustomerId }).from(s.customer).where(eq(s.customer.id, pass.customerId))
    const bucket = Math.floor(Date.now() / BUCKET_MS) * BUCKET_MS
    const session = await createSetupSession(deps.stripe(), {
      passId: pass.id,
      customerId: customer?.stripeCustomerId,
      email: f.email,
      name: `${f.firstName} ${f.lastName}`.trim(),
      expiresAt: Math.floor(bucket / 1000) + SESSION_MINUTES * 60,
      // The key also carries the contact details, so a corrected email or name inside the bucket is a new request, not a 400.
      idempotencyKey: `setup-${pass.id}-${bucket}-${fingerprint(`${f.email}|${f.firstName}|${f.lastName}`)}`,
    })
    return { ok: true, passId: pass.id, sessionId: session.id, clientSecret: session.clientSecret }
  } catch (error) {
    logCheckoutFailure("beginCheckout", "contact", known, error)
    return { ok: false, ...problemOf(error) }
  }
}

/** The pass the Done step shows, from what `passes.activate` returned. Links to Stripe and Jobber are for the admin and stay empty. */
export function passForDone(d: z.infer<typeof PassDetail>, firstName: string): Pass {
  return {
    id: d.id,
    number: d.number,
    season: d.season,
    clientId: d.customerId,
    firstName: d.firstName || firstName,
    town: d.town,
    zones: d.zones,
    turnOnPreference: d.turnOnPreference,
    blowoutPreference: d.blowoutPreference,
    status: "active",
    visits: d.visits.filter((v) => v.kind === "turn-on" || v.kind === "inspection" || v.kind === "blowout").map((v) => ({
      kind: v.kind as "turn-on" | "inspection" | "blowout",
      window: v.window as "May" | "July" | "October",
      amount: v.amount,
      id: v.id,
      ...(v.scheduledOn ? { scheduledAt: instantOf(v.scheduledOn, v.startTime), scheduledOn: v.scheduledOn } : {}),
      ...(v.startTime ? { startTime: v.startTime } : {}),
      ...(v.calendarUrl ? { calendarUrl: v.calendarUrl } : {}),
    })),
    stripeUrl: "",
    jobberUrl: "",
    ...(d.cardLast4 ? { cardLast4: d.cardLast4 } : {}),
    ...(d.cardExpires ? { cardExpires: d.cardExpires } : {}),
    ...(d.consent ? { consent: { termsAcceptedAt: d.consent.termsAcceptedAt ?? d.consent.recordedAt, termsVersion: d.consent.termsVersion ?? "", marketingOptIn: d.consent.marketingOptIn, marketingChannels: d.consent.marketingChannels, source: d.consent.source === "checkout" ? "checkout" : d.consent.source === "admin" ? "admin" : "form", recordedAt: d.consent.recordedAt } } : {}),
    ...(d.needsCustomerHome ? { needsCustomerHome: true } : {}),
  }
}

/**
 * The card step finished: activate the pass from the finished session (the card is read from Stripe, never from the browser),
 * with the terms agreed at Continue (no marketing, `consentForApi`). The caller drains the queue afterwards.
 */
export async function finishCheckoutWith(deps: CheckoutDeps, passId: string, sessionId: string, consent: CheckoutConsent, firstName = ""): Promise<FinishResult> {
  try {
    if (!consent.termsAccepted) return { ok: false, problem: "invalid", message: TERMS_MESSAGE }
    const ctx = await deps.ctx(passId)
    const detail = await callApi(ctx, passesActivate, { id: passId, setupSessionId: sessionId, consent: consentForApi() })
    return { ok: true, pass: passForDone(detail, firstName) }
  } catch (error) {
    logCheckoutFailure("finishCheckout", "card", passId, error)
    if (await sessionExpired(deps, sessionId)) return { ok: false, problem: "expired", message: MESSAGE.expired }
    const problem = problemOf(error)
    // The card is already saved at this point, so the customer is told that, not "we couldn't reach the card form".
    return { ok: false, ...problem, ...(problem.problem === "unavailable" ? { message: FINISH_UNAVAILABLE } : {}) }
  }
}

/** Whether Stripe has expired the card form's session, so the screen opens a new one instead of retrying the old. */
async function sessionExpired(deps: CheckoutDeps, sessionId: string): Promise<boolean> {
  try {
    return (await deps.stripe().checkout.sessions.retrieve(sessionId)).status === "expired"
  } catch {
    return false
  }
}

/**
 * Record the terms as agreed on the pending pass (when the contact step passes), so an activation that Stripe's webhook gets to first
 * (the tab closed after the card was saved) records the same consent. Best effort; the finishing request carries them too.
 */
export async function recordConsentWith(deps: CheckoutDeps, passId: string, consent: CheckoutConsent): Promise<void> {
  try {
    if (!consent.termsAccepted) return
    const ctx = await deps.ctx(passId)
    await callApi(ctx, passesConsent, { id: passId, consent: consentForApi() })
  } catch (error) {
    logCheckoutFailure("recordConsent", "card", passId, error)
  }
}

/**
 * The days to offer on the "Your days" step: `schedule.offerDays` for each visit still on sale this season, in the checkout's own
 * context. A visit whose lookup fails is left out (its day comes from Ryan) rather than stopping the checkout.
 */
export async function offerDaysWith(deps: CheckoutDeps, q: OfferQuery): Promise<Partial<Record<DayKind, OfferedDay[]>>> {
  const ctx = await deps.ctx()
  const offers: Partial<Record<DayKind, OfferedDay[]>> = {}
  for (const v of visitsOnSale(q.inspection, q.today)) {
    try {
      const { days, offers: full } = await callApi(ctx, scheduleOfferDays, { town: q.town as Town, kind: v.key, season: q.season, zones: q.zones })
      // Every start still open that day, so the customer taps their own time (`times`, "HH:MM", soonest first), and the one the engine suggests (`recommended`).
      // A customer is never told who is free: the person is left empty and the server picks the slot's own person when the pass is made.
      offers[v.key] = days.map(({ day, personId, start, window }): OfferedDay => {
        const slots = (full.find((o) => o.day === day)?.slots ?? []).filter((slot) => !("personId" in slot) || personId === undefined || slot.personId === personId)
        return { day, personId: personId ?? "", start, window, times: slots.map((slot) => slot.start).sort(), recommended: slots.find((slot) => slot.recommended)?.start ?? null }
      })
    } catch (error) {
      logCheckoutFailure("offerDays", "contact", undefined, error)
    }
  }
  return offers
}

/**
 * Reserving the next season on the card already on file: the answers become `passes.create` with `renewOf`, which makes the pass
 * active, schedules the days and queues the confirmation. The visitor must hold the signed link or be signed in as the pass's own
 * customer; that is checked here, and only then does the call carry the right to renew that one pass.
 */
export async function renewCheckoutWith(deps: CheckoutDeps, renewal: Pick<RenewalPrefill, "passId" | "token">, f: CheckoutSubmission, principal: PersonPrincipal | null): Promise<FinishResult> {
  try {
    if (!f.consent.termsAccepted) return { ok: false, problem: "invalid", message: TERMS_MESSAGE }
    const probe = await deps.ctx()
    // The signed link is checked against the id as it arrived (a job id, or the old pass id of an earlier link), then the id is resolved.
    const pass = await resolvePassJobAnywhere(probe.db, renewal.passId)
    if (!pass || !mayRenew(pass, { passId: renewal.passId, token: renewal.token, principal })) return { ok: false, problem: "invalid", message: "We couldn't match that link to your pass. Sign in to your Trailhead account and reserve from there." }
    const ctx = await deps.ctx(undefined, renewal.passId)
    const detail = await callApi(ctx, passesCreate, { ...createInput(f), renewOf: renewal.passId, consent: { ...consentForApi(), source: "checkout" as const } })
    return { ok: true, pass: passForDone(detail, f.firstName) }
  } catch (error) {
    logCheckoutFailure("renewCheckout", "card", renewal.passId, error)
    return { ok: false, ...problemOf(error) }
  }
}

/**
 * Holds the times the customer tapped on the days step while they finish (`schedule.hold` for the Season Pass, ten minutes, renewed by the screen while the step is open), so nobody else is
 * offered them. One call holds every time or none; a repeat with the same key renews them and lets go of the rest. Best effort: a refusal (a time taken, the caps, the checkout off) is
 * not told to the customer here, `passes.create` refuses a time that is gone when they continue.
 */
export async function holdDaysWith(deps: CheckoutDeps, q: HoldQuery): Promise<boolean> {
  if (q.days.length === 0) return false
  try {
    const ctx = await deps.ctx()
    await callApi(ctx, scheduleHold, { bookingKey: q.key, purpose: "season-pass", slots: withPersonOrNone(q.days).map((d) => ({ kind: d.kind, town: q.town as Town, zones: q.zones, season: q.season, day: d.day, start: d.start, personId: d.personId })) })
    return true
  } catch {
    return false
  }
}
