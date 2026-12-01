// What a technician sees: the visits assigned to them (the visit's person is them, matched by email) and what belongs to those visits,
// their jobs, customers and properties. Whose visits count is `schedulePeopleFor` (`src/lib/roles.ts`), never a role check here. Everyone else (an admin, any API key, the system) is not narrowed here:
// a null scope means "every record the caller's scopes already allow". Pure; the one loader is `src/api/v1/visible.ts`.

import { normalizeRole } from "@/lib/roles"
import type { Principal } from "./types"

export interface VisibleScope {
  visitIds: ReadonlySet<string>
  jobIds: ReadonlySet<string>
  customerIds: ReadonlySet<string>
  propertyIds: ReadonlySet<string>
}

export type VisibleKind = "visit" | "job" | "customer" | "property"

/** A signed-in person whose role is tech. Only they are narrowed to their own visits. */
export const isTechPrincipal = (p: Principal): boolean => p.kind === "person" && p.type === "admin" && normalizeRole(p.role) === "tech"

/** The scope a tech's own visits make: the visits, and the jobs, customers and properties they belong to. */
export function scopeOfVisits(visits: readonly { id: string; jobId: string; customerId: string; propertyId: string }[]): VisibleScope {
  return {
    visitIds: new Set(visits.map((v) => v.id)),
    jobIds: new Set(visits.map((v) => v.jobId)),
    customerIds: new Set(visits.map((v) => v.customerId)),
    propertyIds: new Set(visits.map((v) => v.propertyId)),
  }
}

/** The scope that sees nothing (a tech with no visits, or a tech whose scope was never loaded: fail closed). */
export const EMPTY_SCOPE: VisibleScope = scopeOfVisits([])

const KEY: Record<VisibleKind, keyof VisibleScope> = { visit: "visitIds", job: "jobIds", customer: "customerIds", property: "propertyIds" }

/** Whether a scope sees a record; a null scope sees everything. A null id (a record that names no visit or job) is never in a scope. */
export function sees(scope: VisibleScope | null, kind: VisibleKind, id: string | null | undefined): boolean {
  if (!scope) return true
  return Boolean(id) && scope[KEY[kind]].has(id!)
}

/**
 * Whether a tech sees a row tied to visits and jobs (a payment, a line, an event, a message): the row's visit is theirs, or the row
 * names no visit and its job is theirs. A row on another person's visit of the same job stays hidden. Null scope: everything.
 */
export function seesRow(scope: VisibleScope | null, row: { visitId?: string | null; jobId?: string | null; customerId?: string | null }, allowCustomerOnly = false): boolean {
  if (!scope) return true
  if (row.visitId) return scope.visitIds.has(row.visitId)
  if (row.jobId) return scope.jobIds.has(row.jobId)
  return allowCustomerOnly && Boolean(row.customerId) && scope.customerIds.has(row.customerId!)
}
