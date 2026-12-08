// What a technician sees and may act on (Hannah, Dec 1 2026; `docs/plans/2026-12-02-tech-scope.md`): the visits assigned to them (the
// visit's person is them, matched by email) and what belongs to those visits, their jobs, customers and properties, plus what they made
// themselves (a job or a customer whose creation event names them, and such a job's visits while nobody else has them). Whose visits count is `schedulePeopleFor` (`src/lib/roles.ts`), never a role check here. Everyone else (an admin, any API key, the system) is not narrowed here:
// a null scope means "every record the caller's scopes already allow". Pure; the one loader is `src/api/v1/visible.ts`.

import { normalizeRole } from "@/lib/roles"
import type { Principal } from "./types"

export interface VisibleScope {
  visitIds: ReadonlySet<string>
  jobIds: ReadonlySet<string>
  customerIds: ReadonlySet<string>
  propertyIds: ReadonlySet<string>
  /** the people whose schedules this person may open and whom they may put a visit on (`schedulePeopleFor`: a tech, themselves) */
  personIds: ReadonlySet<string>
}

/** What a tech made themselves, beyond their own visits: jobs (with the customer and property each is for), customers and those customers' properties. */
export interface OwnRecords {
  jobs?: readonly { id: string; customerId: string; propertyId: string }[]
  customerIds?: readonly string[]
  propertyIds?: readonly string[]
  personIds?: readonly string[]
}

export type VisibleKind = "visit" | "job" | "customer" | "property"

/** A signed-in person whose role is tech. Only they are narrowed to their own visits. */
export const isTechPrincipal = (p: Principal): boolean => p.kind === "person" && p.type === "admin" && normalizeRole(p.role) === "tech"

/** The scope a tech's own visits make: the visits, and the jobs, customers and properties they belong to. */
export function scopeOfVisits(visits: readonly { id: string; jobId: string; customerId: string; propertyId: string }[], own: OwnRecords = {}): VisibleScope {
  const jobs = own.jobs ?? []
  return {
    visitIds: new Set(visits.map((v) => v.id)),
    jobIds: new Set([...visits.map((v) => v.jobId), ...jobs.map((j) => j.id)]),
    customerIds: new Set([...visits.map((v) => v.customerId), ...jobs.map((j) => j.customerId), ...(own.customerIds ?? [])]),
    propertyIds: new Set([...visits.map((v) => v.propertyId), ...jobs.map((j) => j.propertyId), ...(own.propertyIds ?? [])]),
    personIds: new Set(own.personIds ?? []),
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
