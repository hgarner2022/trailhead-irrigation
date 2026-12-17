import "server-only"
import { z } from "zod"
import { whoOf } from "@/lib/events/record"
import { assertBookingOpen } from "@/lib/booking/server/flag"
import { PHOTO_WORDS } from "@/lib/photos/rules"
import { photosConfigured } from "@/lib/photos/store"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { Id } from "../shared"
import { addPhotoByGrant, addRequestPhotoByStaff, listRequestPhotos } from "./request-photos"
import { RequestPhotoOut } from "./schemas"

// The handlers for a request's photos and the photos a booking attaches (rules in request-photos.ts). None is open to a tech: a tech sees no request, and the booking's photo is the
// anonymous booking browser's own. `bookings.addPhoto` is NOT a public agent tool (`PUBLIC_TOOLS`): it is the booking form's own second step.

const blobKey = z.string().min(1).max(300)

export const requestsPhotos = defineHandler({
  name: "requests.photos",
  tech: "deny",
  method: "GET",
  path: "/requests/{id}/photos",
  scope: "read",
  summary: "The photos a request carries, oldest first (what the person sent with it, and any the office added). `url` is `/api/photos/<id>`, which checks the caller again. Staff who may read requests only.",
  input: z.object({ id: Id.describe("The request's id.") }),
  output: z.object({ data: z.array(RequestPhotoOut) }),
  async run(ctx, input) {
    return { data: await listRequestPhotos(ctx, input.id) }
  },
})

export const requestsAddPhoto = defineHandler({
  name: "requests.addPhoto",
  tech: "deny",
  method: "POST",
  path: "/requests/{id}/photos",
  scope: "write",
  status: 201,
  summary:
    "Record a photo on a request once the browser has sent the file straight to the private store (a client upload: `POST /api/photos/upload` with `requestId` issues a token for this request's folder). The server asks the store what it holds, refuses a file over 10 MB or not a JPEG, PNG, HEIC or WebP (and removes it), and writes the request photo; nothing is sent to anyone. Up to 30 photos a request. Staff with the write scope; an archived request is refused.",
  input: z.object({ id: Id.describe("The request's id."), blobKey: blobKey.describe("The pathname the upload answered, `request-photos/<request id>/<name>`.") }),
  output: RequestPhotoOut,
  async run(ctx, input) {
    if (!photosConfigured()) throw new ApiError("unprocessable", PHOTO_WORDS.notSetUp)
    return addRequestPhotoByStaff(ctx, input.id, input.blobKey, whoOf(ctx))
  },
})

export const bookingsAddPhoto = defineHandler({
  name: "bookings.addPhoto",
  tech: "deny",
  method: "POST",
  path: "/bookings/photos",
  scope: "write",
  checkout: true,
  status: 201,
  summary:
    "The booking form's photos, sent after the booking is made: `grant` is the short-lived upload grant the booking answered to the browser that made it (bound to the one visit it booked, or the one request it became), and `blobKey` the file the store answered. The server checks the grant, asks the store what it holds, refuses a file over 10 MB or not a photo (and removes it) and writes it as the customer's photo on that visit (or a photo on that request). Up to 10 photos per grant. Answers only the photo's id: nothing is read back. Refused while online booking is closed.",
  input: z.object({ grant: z.string().min(10).max(300).describe("The upload grant the booking answered."), blobKey: blobKey.describe("The pathname the upload answered.") }),
  output: z.object({ id: Id, on: z.enum(["visit", "request"]) }),
  async run(ctx, input) {
    assertBookingOpen(ctx)
    if (!photosConfigured()) throw new ApiError("unprocessable", PHOTO_WORDS.notSetUp)
    const out = await addPhotoByGrant(ctx, input.grant, input.blobKey)
    return { id: out.id, on: out.kind }
  },
})
