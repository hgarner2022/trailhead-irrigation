import "server-only"
import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import { hasScope } from "@/lib/auth/principal"
import { recordEvent } from "@/lib/events/record"
import { visitName } from "@/lib/events/names"
import { readPhotoGrant } from "@/lib/messaging/tokens"
import { grantFolder, MAX_PHOTOS_BY_GRANT, MAX_PHOTOS_PER_REQUEST, MAX_PHOTOS_PER_VISIT, PHOTO_WORDS, requestPhotoFolder, type GrantTarget } from "@/lib/photos/rules"
import { removeStoredFile } from "@/lib/photos/store"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { isTech } from "../visible"
import type { PhotoOutType, RequestPhotoOutType } from "./schemas"
import { checkedStoredPhoto } from "./stored"

// Photos on a request (docs/plans/2026-12-08-requests-and-quotes-data-model.md, request_photo), and the photos a booking attaches. One place for who may do what:
//   read a request's photos: staff who may read the request (an admin, a read key); never a tech (a tech sees no request), a customer or the public;
//   add to a request: staff with the write scope (not a tech), or the anonymous browser that made it, through its upload grant;
//   the anonymous booking browser adds to the one visit (or request) its booking made, through the grant, and nothing else;
//   a request that became a job (directly, or through a quote that was approved) shows its photos on that job, READ through the request, never copied.

export type RequestPhotoRow = typeof s.requestPhoto.$inferSelect

const isCustomer = (ctx: Ctx) => ctx.principal.kind === "person" && ctx.principal.type === "customer"

/** Whether this caller reads requests and so their photos: staff with the read scope, never a tech, a customer or the public. */
export function mayReadRequestPhotos(ctx: Ctx): boolean {
  const p = ctx.principal
  if (p.kind === "public" || isCustomer(ctx) || isTech(ctx)) return false
  return hasScope(p, "read")
}

/** Whether this caller adds a photo to a request by hand: staff with the write scope, never a tech, a customer or the public (the public adds only through a grant). */
export function mayAddRequestPhotos(ctx: Ctx): boolean {
  const p = ctx.principal
  if (p.kind === "public" || isCustomer(ctx) || isTech(ctx)) return false
  return hasScope(p, "write")
}

async function loadRequestRow(ctx: Ctx, id: string) {
  const [row] = await ctx.db.select({ id: s.request.id, archivedAt: s.request.archivedAt }).from(s.request).where(and(eq(s.request.id, id), eq(s.request.organizationId, ctx.organizationId)))
  if (!row) throw notFound("Request")
  return row
}

const countRequestPhotos = async (ctx: Ctx, requestId: string, who?: string) => {
  const [{ n } = { n: 0 }] = await ctx.db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.requestPhoto)
    .where(and(eq(s.requestPhoto.requestId, requestId), isNull(s.requestPhoto.deletedAt), who ? eq(s.requestPhoto.addedBy, who) : undefined))
  return n
}

const countVisitPhotos = async (ctx: Ctx, visitId: string, who?: string) => {
  const [{ n } = { n: 0 }] = await ctx.db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.photo)
    .where(and(eq(s.photo.visitId, visitId), isNull(s.photo.deletedAt), who ? eq(s.photo.addedBy, who) : undefined))
  return n
}

/** The names of the people behind staff `added_by` emails. */
async function namesOf(ctx: Ctx, emails: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (emails.length === 0) return out
  const rows = await ctx.db
    .select({ email: s.person.email, name: s.person.name })
    .from(s.person)
    .where(and(eq(s.person.organizationId, ctx.organizationId), inArray(sql`lower(${s.person.email})`, emails.map((e) => e.toLowerCase()))))
  for (const r of rows) if (r.email) out.set(r.email.toLowerCase(), r.name)
  return out
}

/** Request photos as staff read them. */
export async function shapeRequestPhotos(ctx: Ctx, rows: RequestPhotoRow[]): Promise<RequestPhotoOutType[]> {
  const names = await namesOf(ctx, [...new Set(rows.map((r) => r.addedBy).filter((w) => w.includes("@")))])
  return rows.map((r) => ({
    id: r.id,
    requestId: r.requestId,
    url: `/api/photos/${r.id}`,
    contentType: r.contentType,
    bytes: r.bytes,
    addedBy: r.addedBy,
    addedByName: names.get(r.addedBy.toLowerCase()) ?? null,
    byCustomer: r.addedBy === "customer",
    createdAt: r.createdAt.toISOString(),
  }))
}

/** One request's photos, oldest first, never a deleted one. Refused (as not found) to anyone who may not read requests. */
export async function listRequestPhotos(ctx: Ctx, requestId: string): Promise<RequestPhotoOutType[]> {
  if (!mayReadRequestPhotos(ctx)) throw notFound("Request")
  const request = await loadRequestRow(ctx, requestId)
  const rows = await ctx.db
    .select()
    .from(s.requestPhoto)
    .where(and(eq(s.requestPhoto.organizationId, ctx.organizationId), eq(s.requestPhoto.requestId, request.id), isNull(s.requestPhoto.deletedAt)))
    .orderBy(asc(s.requestPhoto.createdAt), asc(s.requestPhoto.id))
  return shapeRequestPhotos(ctx, rows)
}

/** Writes the request photo row for a key the store holds, after the same checks a visit photo has. The same key answers the same photo. */
async function writeRequestPhoto(ctx: Ctx, requestId: string, blobKey: string, who: string, cap: { total: number; mine?: number }): Promise<RequestPhotoRow> {
  if (!blobKey.startsWith(requestPhotoFolder(requestId)) || blobKey.includes("..")) throw new ApiError("invalid", "That file is not in this request's folder", [{ path: "blobKey", message: "Not this request's folder" }])
  const [already] = await ctx.db.select().from(s.requestPhoto).where(eq(s.requestPhoto.blobKey, blobKey))
  if (already) {
    if (already.requestId !== requestId || already.organizationId !== ctx.organizationId) throw new ApiError("conflict", "That file is already used")
    return already
  }
  const file = await checkedStoredPhoto(blobKey)
  if ((await countRequestPhotos(ctx, requestId)) >= cap.total || (cap.mine !== undefined && (await countRequestPhotos(ctx, requestId, who)) >= cap.mine)) {
    await removeStoredFile(blobKey)
    throw new ApiError("unprocessable", PHOTO_WORDS.tooManyRequest)
  }
  const [row] = await ctx.db
    .insert(s.requestPhoto)
    .values({ organizationId: ctx.organizationId, requestId, blobKey, contentType: file.contentType.toLowerCase(), bytes: file.size, addedBy: who, createdAt: ctx.now })
    .returning()
  return row!
}

/** Staff add a photo to a request by hand (`requests.addPhoto`). */
export async function addRequestPhotoByStaff(ctx: Ctx, requestId: string, blobKey: string, who: string): Promise<RequestPhotoOutType> {
  if (!mayAddRequestPhotos(ctx)) throw notFound("Request")
  const request = await loadRequestRow(ctx, requestId)
  if (request.archivedAt) throw new ApiError("unprocessable", "This request is archived")
  const row = await writeRequestPhoto(ctx, request.id, blobKey, who, { total: MAX_PHOTOS_PER_REQUEST })
  return (await shapeRequestPhotos(ctx, [row]))[0]!
}

/**
 * The record a grant may still add to, or a refusal: the grant must be signed, unexpired and for a record of this organization that still takes photos (a visit not canceled or skipped,
 * a request not archived), with room under both the grant's own cap and the record's. Asked by the upload-token route before it issues a token and by `bookings.addPhoto` before it writes.
 */
export async function grantRoom(ctx: Ctx, grant: string): Promise<GrantTarget> {
  const target = readPhotoGrant(grant, ctx.now)
  if (!target) throw new ApiError("forbidden", "That upload link is not valid any more")
  if (target.kind === "visit") {
    const [visit] = await ctx.db.select({ id: s.visit.id, status: s.visit.status }).from(s.visit).where(and(eq(s.visit.id, target.id), eq(s.visit.organizationId, ctx.organizationId)))
    if (!visit) throw new ApiError("forbidden", "That upload link is not valid any more")
    if (visit.status === "cancelled" || visit.status === "skipped") throw new ApiError("unprocessable", "This visit was canceled")
    if ((await countVisitPhotos(ctx, visit.id)) >= MAX_PHOTOS_PER_VISIT || (await countVisitPhotos(ctx, visit.id, "customer")) >= MAX_PHOTOS_BY_GRANT) throw new ApiError("unprocessable", PHOTO_WORDS.tooMany)
    return target
  }
  const [request] = await ctx.db.select({ id: s.request.id, archivedAt: s.request.archivedAt }).from(s.request).where(and(eq(s.request.id, target.id), eq(s.request.organizationId, ctx.organizationId)))
  if (!request) throw new ApiError("forbidden", "That upload link is not valid any more")
  if (request.archivedAt) throw new ApiError("unprocessable", "This request is archived")
  if ((await countRequestPhotos(ctx, request.id)) >= MAX_PHOTOS_PER_REQUEST || (await countRequestPhotos(ctx, request.id, "customer")) >= MAX_PHOTOS_BY_GRANT) throw new ApiError("unprocessable", PHOTO_WORDS.tooManyRequest)
  return target
}

export type GrantPhotoOut = { kind: "visit" | "request"; id: string; targetId: string }

/**
 * Records a photo the booking browser sent through its grant (`bookings.addPhoto`): on a booked visit it is the visit's own photo, added by `customer` (so the customer sees it as their own,
 * and the staff story reads "Added when booked"); on a request it is a request photo. Answers only the new photo's id and what it is on: the caller reads nothing back.
 */
export async function addPhotoByGrant(ctx: Ctx, grant: string, blobKey: string): Promise<GrantPhotoOut> {
  const target = await grantRoom(ctx, grant)
  if (!blobKey.startsWith(grantFolder(target)) || blobKey.includes("..")) throw new ApiError("invalid", "That file is not in this upload's folder", [{ path: "blobKey", message: "Not this upload's folder" }])
  if (target.kind === "request") {
    const row = await writeRequestPhoto(ctx, target.id, blobKey, "customer", { total: MAX_PHOTOS_PER_REQUEST, mine: MAX_PHOTOS_BY_GRANT })
    return { kind: "request", id: row.id, targetId: target.id }
  }
  const [already] = await ctx.db.select().from(s.photo).where(eq(s.photo.blobKey, blobKey))
  if (already) {
    if (already.visitId !== target.id || already.organizationId !== ctx.organizationId) throw new ApiError("conflict", "That file is already used")
    return { kind: "visit", id: already.id, targetId: target.id }
  }
  const [visit] = await ctx.db.select({ id: s.visit.id, jobId: s.visit.jobId, customerId: s.visit.customerId, kind: s.visit.kind }).from(s.visit).where(eq(s.visit.id, target.id))
  const file = await checkedStoredPhoto(blobKey)
  if ((await countVisitPhotos(ctx, visit!.id)) >= MAX_PHOTOS_PER_VISIT || (await countVisitPhotos(ctx, visit!.id, "customer")) >= MAX_PHOTOS_BY_GRANT) {
    await removeStoredFile(blobKey)
    throw new ApiError("unprocessable", PHOTO_WORDS.tooMany)
  }
  const [row] = await ctx.db
    .insert(s.photo)
    .values({ organizationId: ctx.organizationId, visitId: visit!.id, jobId: visit!.jobId, customerId: visit!.customerId, blobKey, contentType: file.contentType.toLowerCase(), bytes: file.size, addedBy: "customer", shownToCustomer: true, createdAt: ctx.now })
    .returning()
  await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "visit", aboutId: visit!.id, customerId: visit!.customerId, jobId: visit!.jobId, visitId: visit!.id, kind: "visit.photo_added", detail: { photoId: row!.id, name: visitName(visit!.kind), atBooking: true }, who: "customer", at: ctx.now })
  return { kind: "visit", id: row!.id, targetId: visit!.id }
}

/** The photo ids among these that were sent with the booking (their `visit.photo_added` event says so). */
export async function bookedPhotoIds(ctx: Ctx, visitIds: string[]): Promise<Set<string>> {
  if (visitIds.length === 0) return new Set()
  const rows = await ctx.db
    .select({ photoId: sql<string>`${s.event.detail}->>'photoId'` })
    .from(s.event)
    .where(and(eq(s.event.organizationId, ctx.organizationId), eq(s.event.kind, "visit.photo_added"), inArray(s.event.visitId, visitIds), sql`${s.event.detail}->>'atBooking' = 'true'`))
  return new Set(rows.map((r) => r.photoId))
}

/**
 * The photos of the requests some jobs came from (`request.became_job_id`, or the quote it became when that quote's job is this one), read through the request and never copied, shaped as
 * the job's photos: each on the job's first visit (empty while it has none), by the customer, "Added when booked". Staff who may read requests only; a tech and a customer get none. `jobIds` null means every job.
 */
export async function requestPhotosForJobs(ctx: Ctx, jobIds: string[] | null): Promise<PhotoOutType[]> {
  if (!mayReadRequestPhotos(ctx)) return []
  if (jobIds && jobIds.length === 0) return []
  const rows = await ctx.db
    .select({ photo: s.requestPhoto, jobId: s.job.id, customerId: s.job.customerId })
    .from(s.requestPhoto)
    .innerJoin(s.request, eq(s.request.id, s.requestPhoto.requestId))
    .innerJoin(s.job, and(eq(s.job.organizationId, s.request.organizationId), or(eq(s.job.id, s.request.becameJobId), and(sql`${s.request.becameQuoteId} is not null`, eq(s.job.quoteId, s.request.becameQuoteId)))))
    .where(and(eq(s.requestPhoto.organizationId, ctx.organizationId), isNull(s.requestPhoto.deletedAt), jobIds ? inArray(s.job.id, jobIds) : undefined))
    .orderBy(asc(s.requestPhoto.createdAt), asc(s.requestPhoto.id))
  if (rows.length === 0) return []
  const jobs = [...new Set(rows.map((r) => r.jobId))]
  const visits = await ctx.db.select({ id: s.visit.id, jobId: s.visit.jobId }).from(s.visit).where(and(eq(s.visit.organizationId, ctx.organizationId), inArray(s.visit.jobId, jobs))).orderBy(asc(s.visit.createdAt), asc(s.visit.id))
  const firstVisit = new Map<string, string>()
  for (const v of visits) if (!firstVisit.has(v.jobId)) firstVisit.set(v.jobId, v.id)
  const shaped = await shapeRequestPhotos(ctx, rows.map((r) => r.photo))
  const out: PhotoOutType[] = []
  rows.forEach((r, i) => {
    // a job made from an approved quote has no visit until the office adds one: the photo is still the job's, with no visit to sit on
    const visitId = firstVisit.get(r.jobId) ?? ""
    const p = shaped[i]!
    out.push({ id: p.id, visitId, jobId: r.jobId, customerId: r.customerId, url: p.url, contentType: p.contentType, bytes: p.bytes, addedBy: p.addedBy, addedByName: p.addedByName, byCustomer: p.byCustomer, shownToCustomer: false, checklistItemId: null, canRemove: false, createdAt: p.createdAt, addedAtBooking: p.byCustomer, fromRequest: true })
  })
  return out
}

/** Marks the customer's booking photos among visit photos as "Added when booked" (staff only). */
export async function markBooked(ctx: Ctx, photos: PhotoOutType[]): Promise<PhotoOutType[]> {
  if (isCustomer(ctx) || ctx.principal.kind === "public") return photos
  const theirs = photos.filter((p) => p.byCustomer)
  if (theirs.length === 0) return photos
  const booked = await bookedPhotoIds(ctx, [...new Set(theirs.map((p) => p.visitId))])
  return photos.map((p) => (booked.has(p.id) ? { ...p, addedAtBooking: true } : p))
}

/**
 * The request photo a caller may read, or null (the serving route answers one plain 404, never saying whether it exists). Tries each context the caller could be, as the visit photo route
 * does; only staff who may read requests are admitted.
 */
export async function findReadableRequestPhoto(db: Ctx["db"], id: string, getContexts: () => Promise<Ctx[]>): Promise<RequestPhotoRow | null> {
  const [row] = await db.select().from(s.requestPhoto).where(and(eq(s.requestPhoto.id, id), isNull(s.requestPhoto.deletedAt)))
  if (!row) return null
  for (const ctx of await getContexts()) if (ctx.organizationId === row.organizationId && mayReadRequestPhotos(ctx)) return row
  return null
}

/** May one of these (signed-in) callers add a photo to this request by hand? The upload-token route asks before it issues a token. */
export async function authorizeRequestUpload(contexts: Ctx[], requestId: string): Promise<Ctx> {
  if (contexts.length === 0) throw new ApiError("unauthorized", "Sign in to add a photo")
  for (const ctx of contexts) {
    if (!mayAddRequestPhotos(ctx)) continue
    const request = await loadRequestRow(ctx, requestId)
    if (request.archivedAt) throw new ApiError("unprocessable", "This request is archived")
    if ((await countRequestPhotos(ctx, request.id)) >= MAX_PHOTOS_PER_REQUEST) throw new ApiError("unprocessable", PHOTO_WORDS.tooManyRequest)
    return ctx
  }
  throw notFound("Request")
}
