import "server-only"
import { and, eq, inArray, sql, type Column, type SQL } from "drizzle-orm"
import * as s from "@/db/schema"
import { schedulePeopleFor } from "@/lib/roles"
import { EMPTY_SCOPE, isTechPrincipal, scopeOfVisits, sees, seesRow, type VisibleKind, type VisibleScope } from "@/lib/auth/visible-visits"
import type { Ctx } from "../core/context"
import { notFound } from "../core/errors"

// The one rule for what a technician sees (owner decision, Nov 30 2026): the visits assigned to them, everywhere, and the job, customer,
// property, lines, payments, invoices, events and messages that belong to those visits. A record outside it answers not found, the same
// as a missing one. `callApi` loads the scope before every handler a tech calls, so the sync checks below read a fresh scope; a tech whose
// scope was never loaded sees nothing (fail closed). Everyone else gets a null scope and is not narrowed here.

const loaded = new WeakMap<object, VisibleScope>()

export const isTech = (ctx: Pick<Ctx, "principal">) => isTechPrincipal(ctx.principal)

/** Reads the tech's own visits (the visit's person has their email) and keeps the scope for this principal. Null for anyone else. */
export async function loadVisibleScope(ctx: Ctx): Promise<VisibleScope | null> {
  const p = ctx.principal
  if (!isTechPrincipal(p) || p.kind !== "person") return null
  // Whose schedules this person may open is `schedulePeopleFor` (a tech: themselves; a later tech lead: their team too).
  const people = await ctx.db.select({ id: s.person.id, role: s.person.role, email: s.person.email }).from(s.person).where(eq(s.person.organizationId, ctx.organizationId))
  const me = people.find((x) => x.email?.toLowerCase() === p.email.toLowerCase())
  const mine = me ? schedulePeopleFor(me, people).map((x) => x.id) : []
  const rows = mine.length
    ? await ctx.db
        .select({ id: s.visit.id, jobId: s.visit.jobId, customerId: s.visit.customerId, propertyId: s.visit.propertyId })
        .from(s.visit)
        .where(and(eq(s.visit.organizationId, ctx.organizationId), inArray(s.visit.personId, mine)))
    : []
  const scope = scopeOfVisits(rows)
  loaded.set(p, scope)
  return scope
}

/** The scope `loadVisibleScope` read for this caller: null for anyone who is not a tech, the empty scope for a tech never loaded. */
export function visibleScope(ctx: Pick<Ctx, "principal">): VisibleScope | null {
  if (!isTech(ctx)) return null
  return loaded.get(ctx.principal) ?? EMPTY_SCOPE
}

/** Whether the caller sees this record. */
export const canSee = (ctx: Pick<Ctx, "principal">, kind: VisibleKind, id: string | null | undefined) => sees(visibleScope(ctx), kind, id)

/** Whether the caller sees a row tied to a visit or a job (a payment, a line, an event, a message). */
export const canSeeRow = (ctx: Pick<Ctx, "principal">, row: { visitId?: string | null; jobId?: string | null; customerId?: string | null }, allowCustomerOnly = false) =>
  seesRow(visibleScope(ctx), row, allowCustomerOnly)

const LABEL: Record<VisibleKind, string> = { visit: "Visit", job: "Job", customer: "Customer", property: "Property" }

/** Throws not found (the same answer as a missing record) unless the caller sees it. */
export function assertSees(ctx: Pick<Ctx, "principal">, kind: VisibleKind, id: string | null | undefined, label = LABEL[kind]): void {
  if (!canSee(ctx, kind, id)) throw notFound(label)
}

/** A `where` part keeping a column to the caller's scope: undefined (no narrowing) for anyone but a tech, `false` for an empty set. */
export function inScope(ctx: Pick<Ctx, "principal">, column: Column | SQL, kind: VisibleKind): SQL | undefined {
  const scope = visibleScope(ctx)
  if (!scope) return undefined
  const ids = [...scope[({ visit: "visitIds", job: "jobIds", customer: "customerIds", property: "propertyIds" } as const)[kind]]]
  return ids.length ? inArray(column as Column, ids) : sql`false`
}

/**
 * A `where` part for rows tied to a visit or a job, the SQL form of `canSeeRow` (a row on a colleague's visit of the same job stays out).
 * Given `customerColumn`, a row that names neither a visit nor a job (a note about the customer or the property) is seen for a customer of
 * the tech's own visits, as `canSeeRow(..., true)` does.
 */
export function rowInScope(ctx: Pick<Ctx, "principal">, visitColumn: Column, jobColumn: Column, customerColumn?: Column): SQL | undefined {
  const scope = visibleScope(ctx)
  if (!scope) return undefined
  const visits = [...scope.visitIds]
  const jobs = [...scope.jobIds]
  const customers = [...scope.customerIds]
  if (!visits.length) return sql`false`
  const byCustomer = customerColumn ? sql` or (${visitColumn} is null and ${jobColumn} is null and ${inArray(customerColumn, customers)})` : sql``
  return sql`((${visitColumn} is not null and ${inArray(visitColumn, visits)}) or (${visitColumn} is null and ${inArray(jobColumn, jobs)})${byCustomer})`
}
