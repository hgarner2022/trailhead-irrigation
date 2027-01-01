import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"
import { NextResponse } from "next/server"
import { ApiError } from "@/api/core/errors"
import { publicCallAllowed } from "@/api/core/public-rate"
import { loadBrakeLimits } from "@/lib/settings/server/booking-limits"
import { authorizeUpload } from "@/api/v1/photos/authorize"
import { authorizeRequestUpload, grantRoom } from "@/api/v1/photos/request-photos"
import { clientIpFrom } from "@/app/(checkout)/season-pass/checkout/client-ip"
import { ctxForCheckout } from "@/lib/admin/api-ctx"
import { BOOKING_CLOSED } from "@/lib/booking/server/flag"
import { bookingFormEnabled } from "@/lib/flags"
import { grantFolder, MAX_PHOTO_BYTES, personPhotoFolder, PHOTO_TYPES, photoFolder, PHOTO_WORDS, requestPhotoFolder } from "@/lib/photos/rules"
import { photosConfigured } from "@/lib/photos/store"
import { personForPhoto } from "@/api/v1/people/photo"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { photoContexts } from "../contexts"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * The token for a browser's direct upload to the private store. A photo can be 10 MB and a function takes 4.5 MB, so the file never passes through
 * here: the browser asks for a token, sends the file to the store, then tells `photos.add`, which asks the store what it holds and writes the row.
 * The token is for one file path inside `photos/<visit id>/` and only after the photo rules (`assertCanAdd`) admit the caller for that visit;
 * it allows only the photo types, at most 10 MB, with a random suffix. There is no completion callback: nothing here writes a row.
 * Two more ways in, each to its own folder: the booking browser's `grant` (the short-lived upload grant its booking answered, bound to the one visit or request it made, honoured only while
 * online booking is open, rate-limited like the anonymous checkout and capped per grant), the office's `requestId` (`request-photos/<request id>/`, staff with the write scope), and a staff
 * member's picture, `personId` (`person-photos/<person id>/`: an admin for anyone, a tech for themselves; `people.setPhoto` then keeps it).
 */
export async function POST(request: Request) {
  let body: HandleUploadBody
  try {
    body = (await request.json()) as HandleUploadBody
  } catch {
    return NextResponse.json({ error: "Send the upload request as JSON" }, { status: 400 })
  }
  try {
    const answer = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!photosConfigured()) throw new ApiError("unprocessable", PHOTO_WORDS.notSetUp)
        let visitId = ""
        let link: string | null = null
        let grant = ""
        let requestId = ""
        let personId = ""
        try {
          const parsed = JSON.parse(clientPayload ?? "{}") as { visitId?: unknown; link?: unknown; grant?: unknown; requestId?: unknown; personId?: unknown }
          visitId = typeof parsed.visitId === "string" ? parsed.visitId : ""
          link = typeof parsed.link === "string" && parsed.link ? parsed.link : null
          grant = typeof parsed.grant === "string" ? parsed.grant : ""
          requestId = typeof parsed.requestId === "string" ? parsed.requestId : ""
          personId = typeof parsed.personId === "string" ? parsed.personId : ""
        } catch {
          // falls through to the refusal below
        }
        const token = { allowedContentTypes: [...PHOTO_TYPES], maximumSizeInBytes: MAX_PHOTO_BYTES, addRandomSuffix: true }
        if (pathname.includes("..")) throw new ApiError("invalid", "That file is not in the right folder")
        // The booking browser's photos: only with the grant its booking answered, only while online booking is open, only into the one record the grant names.
        if (grant) {
          if (!bookingFormEnabled()) throw new ApiError("not_found", BOOKING_CLOSED)
          const ctx = await ctxForCheckout(undefined, { clientIp: clientIpFrom(request.headers) })
          if (!publicCallAllowed(ctx.clientIp, undefined, ctx.now, await loadBrakeLimits(() => ctx.db, ctx.organizationId))) throw new ApiError("rate_limited", "Too many requests. Wait a minute and try again.")
          const target = await grantRoom(ctx, grant)
          if (!pathname.startsWith(grantFolder(target))) throw new ApiError("invalid", "That file is not in this upload's folder")
          return { ...token, tokenPayload: JSON.stringify({ [target.kind === "visit" ? "visitId" : "requestId"]: target.id }) }
        }
        // The office adding a photo to a request by hand.
        if (requestId) {
          if (!pathname.startsWith(requestPhotoFolder(requestId))) throw new ApiError("invalid", "That file is not in the request's folder")
          await authorizeRequestUpload(await photoContexts(requestId, null), requestId)
          return { ...token, tokenPayload: JSON.stringify({ requestId }) }
        }
        // A staff member's own picture (or, for an admin, anyone's): signed in, into that person's folder only.
        if (personId) {
          if (!pathname.startsWith(personPhotoFolder(personId))) throw new ApiError("invalid", "That file is not in this person's folder")
          await personForPhoto(await ctxFromSession().catch(() => { throw new ApiError("unauthorized", "Sign in to add a photo") }), personId)
          return { ...token, tokenPayload: JSON.stringify({ personId }) }
        }
        if (!visitId || !pathname.startsWith(photoFolder(visitId))) throw new ApiError("invalid", "That file is not in the visit's folder")
        await authorizeUpload(await photoContexts(visitId, link), visitId)
        return { ...token, tokenPayload: JSON.stringify({ visitId }) }
      },
    })
    return NextResponse.json(answer)
  } catch (error) {
    if (error instanceof ApiError) return NextResponse.json({ error: error.message }, { status: error.status })
    console.error("photo upload token", error)
    return NextResponse.json({ error: PHOTO_WORDS.uploadFailed }, { status: 400 })
  }
}
