import { z } from "zod"
import { Id } from "../shared"

export const PhotoOut = z.object({
  id: Id,
  /** the visit it is on; for a request's photo (`fromRequest`) the job's first visit, empty while the job has no visit yet */
  visitId: z.string(),
  jobId: Id,
  customerId: Id,
  /** `/api/photos/<id>`: the one address a browser uses; the route checks who is asking. The file's own address in the private store is never served. */
  url: z.string(),
  contentType: z.string(),
  bytes: z.number().int(),
  /** `customer` for the customer's own upload; for staff, who added it as an event's `who` reads (the email), left out for a customer, who is told `staff`. */
  addedBy: z.string(),
  /** the person's name, looked up by email like `event.who`; null for the customer's own and for a customer reading */
  addedByName: z.string().nullable(),
  byCustomer: z.boolean(),
  shownToCustomer: z.boolean(),
  /** the checklist item this photo was taken for; null for an ordinary visit photo, and always null for a customer reading (the checklist is staff only) */
  checklistItemId: Id.nullable(),
  /** whether this caller may delete it (the person who added it, an owner, a key with the admin scope; a customer their own) */
  canRemove: z.boolean(),
  createdAt: z.string(),
  /** staff only: the customer sent it with the booking form (the visit's photo) or with the request the job came from; the job page says "Added when booked" */
  addedAtBooking: z.boolean().optional(),
  /** staff only: a photo of the request this job came from, read through the request (not a copy); `visitId` is then the job's first visit, so the job page groups it with the customer's */
  fromRequest: z.boolean().optional(),
})
export type PhotoOutType = z.infer<typeof PhotoOut>

export const PhotoList = z.object({ data: z.array(PhotoOut) })

/** A photo a request carries (`request_photo`), as staff read it on the request page. The address is `/api/photos/<id>`, which checks the caller again; there is no customer view. */
export const RequestPhotoOut = z.object({
  id: Id,
  requestId: Id,
  url: z.string(),
  contentType: z.string(),
  bytes: z.number().int(),
  /** `customer` for what the person sent with the request; staff: the email that added it */
  addedBy: z.string(),
  addedByName: z.string().nullable(),
  byCustomer: z.boolean(),
  createdAt: z.string(),
})
export type RequestPhotoOutType = z.infer<typeof RequestPhotoOut>
