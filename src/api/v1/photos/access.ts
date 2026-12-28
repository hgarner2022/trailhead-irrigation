import "server-only"
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import { hasScope } from "@/lib/auth/principal"
import { whoOf } from "@/lib/events/record"
import { isAdminRole } from "@/lib/roles"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { selfCustomerId } from "../portal/self"
import { isTech } from "../visible"
import type { PhotoOutType } from "./schemas"
import { markBooked, requestPhotosForJobs } from "./request-photos"
import { customerSees } from "@/lib/photos/customer-sees"

// Who may see, add and delete a photo. One place, read by `photos.*`, the upload-token route and the serving route, so they never disagree:
//   an admin and a write key: every photo of the organization;
//   a tech (asked BEFORE the write scope, which a tech holds too): the visits they have had (the visit's person is them), where they see
//   every photo, add, and remove their own uploads (showing one to the customer, `photos.update`, stays the office's); another visit answers not found, as every other record outside their own
//   visits does (`src/api/v1/visible.ts`: `callApi` has already refused a visit or photo outside their scope, and this is stricter still,
//   since a visit they made that nobody has yet is in their scope but has no photos of theirs);
//   a read key: reads every photo, adds nothing;
//   a customer (signed in, or by a text's link for that one visit): their own visits; their own uploads, and the staff photos marked
//   shown-to-customer once the visit is Done.

export type PhotoRow = typeof s.photo.$inferSelect
export type VisitRow = Pick<typeof s.visit.$inferSelect, "id" | "organizationId" | "jobId" | "customerId" | "personId" | "status" | "kind">

export { isTech }
const isOwnerLike = (ctx: Ctx) => {
  const p = ctx.principal
  if (p.kind === "person") return p.type === "admin" && isAdminRole(p.role)
  return p.kind === "api-key" && p.scopes.includes("admin")
}

export async function loadVisitRow(ctx: Ctx, visitId: string): Promise<VisitRow> {
  const [row] = await ctx.db
    .select({ id: s.visit.id, organizationId: s.visit.organizationId, jobId: s.visit.jobId, customerId: s.visit.customerId, personId: s.visit.personId, status: s.visit.status, kind: s.visit.kind })
    .from(s.visit)
    .where(and(eq(s.visit.id, visitId), eq(s.visit.organizationId, ctx.organizationId)))
  if (!row) throw notFound("Visit")
  return row
}

/** Whether the signed-in tech is the person on this visit (matched by email, like a tech's other records). */
async function techHadVisit(ctx: Ctx, visit: VisitRow): Promise<boolean> {
  const p = ctx.principal
  if (p.kind !== "person" || !visit.personId) return false
  const [row] = await ctx.db
    .select({ id: s.person.id })
    .from(s.person)
    .where(and(eq(s.person.id, visit.personId), eq(s.person.organizationId, ctx.organizationId), sql`lower(${s.person.email}) = lower(${p.email})`))
  return Boolean(row)
}

/** The caller is the customer this visit belongs to. */
export const isOwnCustomer = (ctx: Ctx, visit: Pick<VisitRow, "customerId">) => selfCustomerId(ctx) === visit.customerId

/** Throws unless the caller may read this visit's photos. */
export async function assertCanRead(ctx: Ctx, visit: VisitRow): Promise<void> {
  const p = ctx.principal
  if (p.kind === "public") throw new ApiError("forbidden", "Photos are not open to this caller")
  if (p.kind === "person" && p.type === "customer") {
    if (!isOwnCustomer(ctx, visit)) throw new ApiError("forbidden", "That visit belongs to another customer")
    return
  }
  // the tech's rule is asked first: a tech holds the write scope now, and it must never open a colleague's visit
  if (isTech(ctx)) {
    if (await techHadVisit(ctx, visit)) return
    throw notFound("Visit")
  }
  if (hasScope(p, "write") || (p.kind === "api-key" && hasScope(p, "read"))) return
  throw new ApiError("forbidden", "Photos are for the person who had the visit")
}

/** Throws unless the caller may add a photo to this visit. */
export async function assertCanAdd(ctx: Ctx, visit: VisitRow): Promise<void> {
  const p = ctx.principal
  if (p.kind === "public") throw new ApiError("forbidden", "Photos are not open to this caller")
  if (p.kind === "person" && p.type === "customer") {
    if (!isOwnCustomer(ctx, visit)) throw new ApiError("forbidden", "That visit belongs to another customer")
    if (visit.status === "cancelled" || visit.status === "skipped") throw new ApiError("unprocessable", "This visit was canceled")
    return
  }
  if (isTech(ctx)) {
    if (await techHadVisit(ctx, visit)) return
    throw notFound("Visit")
  }
  if (hasScope(p, "write")) return
  if (p.kind === "api-key") throw new ApiError("forbidden", "A read key cannot add photos")
  throw new ApiError("forbidden", "Photos are for the person who had the visit")
}

/** Whether a customer reads this photo: their own upload, or a staff photo marked shown once the visit is Done (the rule lives in `src/lib/photos/customer-sees.ts`). */
export { customerSees }

/** Whether the caller may delete this photo: the person who added it, an admin (or a key with the admin scope), the customer for their own. */
export function mayRemove(ctx: Ctx, photo: Pick<PhotoRow, "addedBy" | "customerId">): boolean {
  const p = ctx.principal
  if (p.kind === "person" && p.type === "customer") return photo.addedBy === "customer" && photo.customerId === p.customerId
  if (p.kind === "public") return false
  return isOwnerLike(ctx) || photo.addedBy === whoOf(ctx)
}

/** The photo rows of some visits, oldest first, never a deleted one, always inside the organization. */
export async function photoRowsOf(ctx: Ctx, where: { visitIds?: string[]; jobId?: string }): Promise<PhotoRow[]> {
  if (where.visitIds && where.visitIds.length === 0) return []
  return ctx.db
    .select()
    .from(s.photo)
    .where(
      and(
        eq(s.photo.organizationId, ctx.organizationId),
        isNull(s.photo.deletedAt),
        where.visitIds ? inArray(s.photo.visitId, where.visitIds) : undefined,
        where.jobId ? eq(s.photo.jobId, where.jobId) : undefined,
      ),
    )
    .orderBy(asc(s.photo.createdAt), asc(s.photo.id))
}

/**
 * The photos the admin screens carry (`AdminData.photos`), oldest first: the organization's newest `limit` for staff and a read key, and for a tech
 * only the visits they have had. Called by `live.ts` with the caller's own context, so it is the same rule as `photos.list`.
 */
export async function loadAdminPhotos(ctx: Ctx, limit = 3000): Promise<PhotoOutType[]> {
  const p = ctx.principal
  if (p.kind === "public" || (p.kind === "person" && p.type === "customer")) return []
  const mine = isTech(ctx) && p.kind === "person"
    ? sql`${s.photo.visitId} in (select v.id from visit v join person pe on pe.id = v.person_id where v.organization_id = ${ctx.organizationId} and lower(pe.email) = lower(${p.email}))`
    : isTech(ctx) ? sql`false` : undefined
  if (!isTech(ctx) && !hasScope(p, "read")) return []
  const visitPhotos = async () => {
    const rows = await ctx.db
      .select()
      .from(s.photo)
      .where(and(eq(s.photo.organizationId, ctx.organizationId), isNull(s.photo.deletedAt), mine))
      .orderBy(desc(s.photo.createdAt), desc(s.photo.id))
      .limit(limit)
    return markBooked(ctx, await shapePhotos(ctx, rows.reverse(), new Map()))
  }
  // the customer's booking photos read "Added when booked"; a request's photos are shown on the job it became, read through the request (never for a tech, who sees no request)
  const [own, fromRequests] = await Promise.all([visitPhotos(), requestPhotosForJobs(ctx, null)])
  return [...own, ...fromRequests]
}

/** The names of the people behind some staff `added_by` emails, in one query. */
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

/** Rows as the API shows them to this caller; a customer is left only the photos `customerSees` allows and never learns a staff email. */
export async function shapePhotos(ctx: Ctx, rows: PhotoRow[], visits: Map<string, Pick<VisitRow, "status">>): Promise<PhotoOutType[]> {
  const customer = ctx.principal.kind === "person" && ctx.principal.type === "customer"
  const seen = customer ? rows.filter((r) => customerSees(r, visits.get(r.visitId) ?? { status: "unscheduled" })) : rows
  const names = customer ? new Map<string, string>() : await namesOf(ctx, [...new Set(seen.map((r) => r.addedBy).filter((w) => w.includes("@")))])
  return seen.map((r) => ({
    id: r.id,
    visitId: r.visitId,
    jobId: r.jobId,
    customerId: r.customerId,
    url: `/api/photos/${r.id}`,
    contentType: r.contentType,
    bytes: r.bytes,
    // a customer is told `staff`, and a caller without the write scope (a tech) never reads a colleague's email, as `techEvent` does for the story
    addedBy: customer ? (r.addedBy === "customer" ? "customer" : "staff") : (isTech(ctx) || !hasScope(ctx.principal, "write")) && r.addedBy.includes("@") ? "staff" : r.addedBy,
    addedByName: customer ? null : (names.get(r.addedBy.toLowerCase()) ?? null),
    byCustomer: r.addedBy === "customer",
    shownToCustomer: r.shownToCustomer,
    checklistItemId: customer ? null : r.checklistItemId,
    canRemove: mayRemove(ctx, r),
    createdAt: r.createdAt.toISOString(),
  }))
}
