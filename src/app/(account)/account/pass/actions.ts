"use server"

import { loadCompany } from "@/lib/settings/server/company"
import { callLine } from "@/lib/settings/company"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { passesAddInspection, passesCancel, passesGet, passesStartCardUpdate, passesUpdatePreference } from "@/api/v1/passes/handlers"
import { visitsPick } from "@/api/v1/visits/handlers"
import { ctxFromAccount } from "@/lib/admin/api-ctx"
import { drainAfter } from "@/lib/queue/drain-after"
import type { TimingPreference } from "@/lib/admin/types"
import type { InspectionChoice } from "@/components/blocks/AddInspectionDialog"

// The customer pass page's server actions. Each runs as the signed-in person through `callApi`, so the handlers check that the
// pass is theirs; none takes an identity from the client. Each drains the queue after the response, so the email or text it queued goes now. The two that end in a message to the customer (cancel, pick a day)
// answer `{ ok, message }` so the dialog can say when it did not go through; the rest throw to the page's error boundary.

const PAGE = "/account/pass"
type Result = { ok: true } | { ok: false; message: string }

const failure = (error: unknown, fallback: string): Result => ({ ok: false, message: error instanceof ApiError && error.status < 500 ? error.message : fallback })
/** The fallbacks, with the company's first name and phone (Settings, Company settings). */
const cancelFailed = async () => `We couldn't cancel your pass. Try again. ${callLine(await loadCompany())}`
const dayFailed = async () => `We couldn't save that day. Try another. ${callLine(await loadCompany())}`

/** Ends the pass: unstarted visits come off the schedule, nothing further is charged, the customer is emailed. */
export async function cancelPass(passId: string): Promise<Result> {
  try {
    await callApi(await ctxFromAccount(), passesCancel, { id: passId })
  } catch (error) {
    return failure(error, await cancelFailed())
  }
  drainAfter()
  revalidatePath(PAGE)
  return { ok: true }
}

/** Sends the customer to Stripe's hosted page to update the card. */
export async function startCardUpdate(passId: string): Promise<void> {
  const { url } = await callApi(await ctxFromAccount(), passesStartCardUpdate, { id: passId })
  drainAfter()
  redirect(url)
}

/** Early season, Our recommended or Late season for the turn-on or the blowout, until its day is set. */
export async function changePreference(passId: string, kind: "turn-on" | "blowout", preference: TimingPreference): Promise<Result> {
  try {
    await callApi(await ctxFromAccount(), passesUpdatePreference, { id: passId, kind, preference })
  } catch (error) {
    revalidatePath(PAGE)
    return failure(error, await dayFailed())
  }
  drainAfter()
  revalidatePath(PAGE)
  return { ok: true }
}

/**
 * Adds the July inspection while it may still be added, with what the customer picked in the dialog: a day and an exact time from the server's open times (booked as theirs), or a Preference.
 * A time taken a moment ago answers the API's own sentence and the page is read again, so the dialog offers the times still open.
 */
export async function addInspection(passId: string, choice?: InspectionChoice): Promise<Result> {
  const pick = !choice ? {} : "day" in choice ? (choice.start ? { day: choice.day, start: choice.start } : {}) : { preference: choice.preference }
  try {
    await callApi(await ctxFromAccount(), passesAddInspection, { id: passId, ...pick })
  } catch (error) {
    revalidatePath(PAGE)
    return failure(error, await dayFailed())
  }
  drainAfter()
  revalidatePath(PAGE)
  return { ok: true }
}

