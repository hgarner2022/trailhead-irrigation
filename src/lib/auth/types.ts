import type { AdminRole } from "./allow"

/** A signed-in person: an admin (with a role) or a customer (with their customer row). */
export interface PersonPrincipal {
  kind: "person"
  /** the auth_user id */
  id: string
  email: string
  organizationId: string
  type: "admin" | "customer"
  role?: AdminRole
  customerId?: string
  /** set only by server code that verified a visit link (`verifyVisitLink`): this customer may call `visitLink` handlers for this one visit and nothing else */
  onlyVisitId?: string
}

/** A bearer key, with exactly the scopes it was given. */
export interface ApiKeyPrincipal {
  kind: "api-key"
  id: string
  organizationId: string
  scopes: string[]
}

/**
 * The anonymous checkout visitor: no sign-in, the `checkout` scope only. It may call just the handlers marked
 * `checkout` (passes.create, passes.activate for its own pass, schedule.slots, bookings.create) and nothing else.
 */
export interface PublicPrincipal {
  kind: "public"
  id: "checkout"
  organizationId: string
  scopes: ["checkout"]
  /** the pass this visitor is buying (its job id, or the old pass id a browser stored before the move: the guard resolves both); `passes.activate` is allowed only for it */
  passId?: string
  /** the invoice this visitor is paying: set only by server code that checked the signed pay link. With it the visitor may call `own-invoice` handlers for this one invoice and nothing else */
  invoiceId?: string
  /** the quote this visitor is reading: set only by server code that checked the signed quote link. With it the visitor may call `own-quote` handlers for this one quote and nothing else */
  quoteId?: string
  /** the customer whose marketing email this visitor may turn off: set only by server code that checked the signed unsubscribe link. With it the visitor may call `own-unsubscribe` handlers for this one customer and nothing else */
  unsubscribeCustomerId?: string
  /** the pass this visitor may renew (job id or old pass id, resolved the same way): set only by server code that checked the signed link or the signed-in customer, never from a request */
  renewPassId?: string
}

export type Principal = PersonPrincipal | ApiKeyPrincipal | PublicPrincipal

/** `collect` is the day-to-day money work (Mark done, the Charge button, recording a payment, sending an invoice): `write` and `admin` imply it, and a key may hold it alone. A tech holds `read`, `collect` and `write`, limited to the records they see (`src/api/v1/visible.ts`). */
export type Scope = "read" | "write" | "admin" | "collect"
