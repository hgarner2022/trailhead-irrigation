"use server"

import { loadCompany } from "@/lib/settings/server/company"
import { saveFailedLine } from "@/lib/settings/company"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { signOut } from "@/auth"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { consentSetEmailMarketing } from "@/api/v1/consent/handlers"
import { customersStartCardUpdate, customersUpdateSelf, propertiesUpdateSelf } from "@/api/v1/portal/me"
import { visitsCancelSelf } from "@/api/v1/portal/cancel"
import { photosAdd, photosRemove } from "@/api/v1/photos/handlers"
import { PHOTO_WORDS } from "@/lib/photos/rules"
import type { PhotoItem } from "@/lib/photos/types"
import { ctxFromAccount } from "@/lib/admin/api-ctx"
import { visitLinkCtx } from "./account-data"
import { holdTime, pickTime } from "@/lib/portal/server/reschedule"
import { drainAfter } from "@/lib/queue/drain-after"

// The account's server actions. Each runs as the signed-in customer through `callApi`, so the handlers check that the record is theirs; none takes
// an identity from the client. The ones a form or button answers say `{ ok, message }` so a failure is said in place.

type Result = { ok: true } | { ok: false; message: string }

const failure = (error: unknown, fallback: string): Result => ({ ok: false, message: error instanceof ApiError && error.status < 500 ? error.message : fallback })

/** Moves a visit to the day and exact time the customer tapped (one of the offered days and times, or gives a waiting visit its day and time): the customer is texted the date and time. */
export async function changeMyTime(visitId: string, pick: { day: string; start: string }): Promise<Result> {
  const out = await pickTime(await ctxFromAccount(), visitId, pick)
  // No revalidate here: the sheet that called this is still showing its answer ("Moved to Thursday at 10:30 am"). It refreshes the page when the customer closes it.
  if (out.ok) drainAfter()
  return out
}

/** Holds the time the customer tapped while the sheet is open; best effort, nothing is shown. */
export async function holdMyTime(visitId: string, pick: { day: string; start: string }): Promise<void> {
  await holdTime(await ctxFromAccount(), visitId, pick)
}

/** Cancels a visit that has not happened, with the customer's optional reason: a Season Pass visit is skipped (nothing charged), a one-off is canceled. The customer is texted a note. */
export async function cancelMyVisit(visitId: string, reason: string): Promise<Result> {
  try {
    await callApi(await ctxFromAccount(), visitsCancelSelf, { id: visitId, ...(reason.trim() ? { reason: reason.trim() } : {}) })
  } catch (error) {
    return failure(error, "We couldn't cancel that.")
  }
  // No revalidate here: the visit no longer offers Cancel, so a refresh now would unmount the sheet before it said "Canceled". It refreshes when the customer closes it.
  drainAfter()
  return { ok: true }
}

/** Reschedule from a text's link: the same call as `changeMyTime`, as the link's customer for that one visit. The token rides bound into the action, never read from the page. A link holds no time (the link may call only that one visit's handlers); the pick checks the time is still open. */
export async function changeMyTimeByLink(token: string, visitId: string, pick: { day: string; start: string }): Promise<Result> {
  const ctx = await visitLinkCtx(visitId, token)
  if (!ctx) return { ok: false, message: "This link didn't work. Use the link in your text." }
  const out = await pickTime(ctx, visitId, pick)
  if (out.ok) drainAfter()
  return out
}

/** Cancel from a text's link: the same call as `cancelMyVisit`, for that one visit. */
export async function cancelMyVisitByLink(token: string, visitId: string, reason: string): Promise<Result> {
  const ctx = await visitLinkCtx(visitId, token)
  if (!ctx) return { ok: false, message: "This link didn't work. Use the link in your text." }
  try {
    await callApi(ctx, visitsCancelSelf, { id: visitId, ...(reason.trim() ? { reason: reason.trim() } : {}) })
  } catch (error) {
    return failure(error, "We couldn't cancel that.")
  }
  drainAfter()
  return { ok: true }
}

type PhotoResult = { ok: true; photo: PhotoItem } | { ok: false; message: string }

/**
 * Records a photo the customer's browser just sent to the private store (`photos.add`): their own visit only, always theirs to see, one `visit.photo_added`
 * event by the customer and nothing queued (photos are quiet: no text, no email, no Home row). The file never passes through here.
 */
export async function addMyPhoto(visitId: string, blobKey: string): Promise<PhotoResult> {
  try {
    return { ok: true, photo: await callApi(await ctxFromAccount(), photosAdd, { id: visitId, blobKey }) }
  } catch (error) {
    return failure(error, PHOTO_WORDS.uploadFailed) as PhotoResult
  }
}

/** The same from a text's link: the customer held to that one visit; the token rides bound into the action, never read from the page. */
export async function addMyPhotoByLink(token: string, visitId: string, blobKey: string): Promise<PhotoResult> {
  const ctx = await visitLinkCtx(visitId, token)
  if (!ctx) return { ok: false, message: "This link didn't work. Use the link in your text." }
  try {
    const photo = await callApi(ctx, photosAdd, { id: visitId, blobKey })
    // the picture's address carries the link's token, as the page's own list does, so it shows without a session
    return { ok: true, photo: { ...photo, url: `${photo.url}?t=${encodeURIComponent(token)}` } }
  } catch (error) {
    return failure(error, PHOTO_WORDS.uploadFailed) as PhotoResult
  }
}

/** Removes one of the customer's own photos (`photos.remove`: another customer's, or Ryan's, is refused). */
export async function removeMyPhoto(photoId: string): Promise<Result> {
  try {
    await callApi(await ctxFromAccount(), photosRemove, { id: photoId })
  } catch (error) {
    return failure(error, "We couldn't remove that photo.")
  }
  return { ok: true }
}

/** The customer's own name and mobile. A blank mobile is removed (the day messages then go by email). */
export async function saveContact(fields: { firstName: string; lastName: string; phone: string }): Promise<Result> {
  try {
    await callApi(await ctxFromAccount(), customersUpdateSelf, { firstName: fields.firstName, lastName: fields.lastName, phone: fields.phone.trim() || null })
  } catch (error) {
    return failure(error, saveFailedLine(await loadCompany()))
  }
  revalidatePath("/account", "layout")
  return { ok: true }
}

/** The one marketing switch on Details, Tips and offers by email: appends a consent record when it changes. Receipts and visit reminders are never affected. */
export async function saveEmailOffers(on: boolean): Promise<Result> {
  try {
    await callApi(await ctxFromAccount(), consentSetEmailMarketing, { on })
  } catch (error) {
    return failure(error, saveFailedLine(await loadCompany()))
  }
  revalidatePath("/account", "layout")
  return { ok: true }
}

/** The yard facts of one of the customer's own properties; an empty box clears the fact. */
export async function saveYard(propertyId: string, fields: Record<string, unknown>): Promise<Result> {
  try {
    await callApi(await ctxFromAccount(), propertiesUpdateSelf, { id: propertyId, ...fields })
  } catch (error) {
    return failure(error, saveFailedLine(await loadCompany()))
  }
  revalidatePath("/account", "layout")
  return { ok: true }
}

/** Sends the customer to Stripe's hosted page to update the card on file. */
export async function startCardUpdate(): Promise<void> {
  const { url } = await callApi(await ctxFromAccount(), customersStartCardUpdate, {})
  drainAfter()
  redirect(url)
}

export async function signOutOfAccount(): Promise<void> {
  await signOut({ redirectTo: "/account/sign-in" })
}
