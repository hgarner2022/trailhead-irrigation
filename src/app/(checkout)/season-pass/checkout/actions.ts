"use server"

import { headers } from "next/headers"
import { after } from "next/server"
import { db } from "@/db"
import { ctxForCheckout } from "@/lib/admin/api-ctx"
import { checkoutEnabled } from "@/lib/flags"
import { beginCheckoutWith, FINISH_UNAVAILABLE, finishCheckoutWith, holdDaysWith, offerDaysWith, problemOf, type CheckoutDeps } from "@/lib/pass/server/checkout"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { getStripe } from "@/lib/stripe/client"
import { clientIpFrom } from "./client-ip"
import type { Offers } from "./_screens/checkout-days"
import type { BeginResult, HoldQuery, OfferQuery, CheckoutConsent, CheckoutSubmission, FinishResult } from "./_screens/checkout-submit"

// The checkout's two server actions. They run as the anonymous `public` principal, so they can only reach the four handlers
// that principal is allowed (src/api/core/call.ts), and both return a problem for the screen instead of throwing. The
// logic is in src/lib/pass/server/checkout.ts so it is tested without Next.

// While SEASON_PASS_CHECKOUT is off the page is not-found, and every action refuses first, before it makes a context or reads anything; the handlers refuse the anonymous caller too
// (src/lib/booking/server/flag.ts). A refusal is the screen's own "unavailable" problem.
const closed = () => !checkoutEnabled()

const deps = async (): Promise<CheckoutDeps> => {
  const ip = clientIpFrom(await headers())
  return { ctx: (passId) => ctxForCheckout(passId, { clientIp: ip }), stripe: getStripe }
}

/** Leaving the contact step: the pending pass and the card form's Stripe session. Nothing is charged. */
export async function beginCheckout(submission: CheckoutSubmission, passId?: string): Promise<BeginResult> {
  if (closed()) return { ok: false, ...problemOf(null) }
  return beginCheckoutWith(await deps(), submission, passId)
}

/** The card step finished: activate the pass, then queue the onboarding and the confirmation after the response. */
export async function finishCheckout(passId: string, sessionId: string, consent: CheckoutConsent, firstName?: string): Promise<FinishResult> {
  if (closed()) return { ok: false, problem: "unavailable", message: FINISH_UNAVAILABLE }
  const result = await finishCheckoutWith(await deps(), passId, sessionId, consent, firstName)
  if (result.ok) after(() => drain(db(), handlers))
  return result
}

/** The "Your days" step: the open days to offer for each visit at this address. An empty answer is a possible answer; the step says Ryan sets those days. */
export async function offerDays(query: OfferQuery): Promise<Offers> {
  if (closed()) return {}
  return offerDaysWith(await deps(), query)
}

/** The times tapped on the days step, held while the customer finishes (best effort: nothing is said when a hold is refused). */
export async function holdDays(query: HoldQuery): Promise<boolean> {
  if (closed()) return false
  return holdDaysWith(await deps(), query)
}
