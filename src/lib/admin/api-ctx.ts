import "server-only"
import { cache } from "react"
import { asc, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { makeCtx, systemPrincipal, type Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { accountPrincipal } from "@/lib/auth/account-principal"
import { currentPrincipal } from "@/lib/auth/current"
import { freshSessionPrincipal, sessionPrincipal } from "@/lib/auth/request"
import type { PersonPrincipal } from "@/lib/auth/types"

export interface CtxDeps {
  database?: () => Database
  getSession?: () => Promise<PersonPrincipal | null>
  now?: () => Date
  /** the address the anonymous request came from, for the checkout's rate limit */
  clientIp?: string
}

async function db(deps: CtxDeps): Promise<Database> {
  return deps.database ? deps.database() : (await import("@/db")).db()
}

const session = sessionPrincipal

/** `ctxFromSession()` with nothing injected: one context per server render (React `cache()`; a server action, a route handler and a test get a new one each call). */
const sessionCtx = cache(async (): Promise<Ctx> => {
  const fresh = await freshSessionPrincipal()
  if (!fresh) throw new ApiError("unauthorized", "Sign in to continue")
  return makeCtx((await import("@/db")).db(), fresh)
})

/**
 * The context for a server component or a server action: the signed-in
 * person's principal and organization. Pages and actions then call
 * `callApi(ctx, handler, input)`, the same function the HTTPS route runs, so
 * there is no self-HTTP hop and nothing a screen can do that the API cannot.
 */
export async function ctxFromSession(deps: CtxDeps = {}): Promise<Ctx> {
  // The layout, the page and its loaders each ask within one render: they share one context (so `callApi` re-reads the person once for all of them), and the
  // session and the person are read once. Anything injected (a test's database, session or clock) takes the plain path below.
  if (!deps.database && !deps.getSession && !deps.now && deps.clientIp === undefined) return sessionCtx()
  const principal = await (deps.getSession ?? session)()
  if (!principal) throw new ApiError("unauthorized", "Sign in to continue")
  const database = await db(deps)
  // the person as they are today: out of service is refused, a changed role applies at once (`currentPrincipal`)
  const fresh = await currentPrincipal(database, principal)
  if (!fresh) throw new ApiError("unauthorized", "Sign in to continue")
  return makeCtx(database, fresh, { now: deps.now?.() })
}

/**
 * The context for the customer's account (`/account`): the same as `ctxFromSession`, except that an admin whose email is also a customer's
 * on file acts as that customer there (`accountPrincipal`). The admin screens keep `ctxFromSession`, so the same person is an admin at
 * `/admin` and a customer at `/account`.
 */
export async function ctxFromAccount(deps: CtxDeps = {}): Promise<Ctx> {
  const principal = await (deps.getSession ?? session)()
  if (!principal) throw new ApiError("unauthorized", "Sign in to continue")
  const database = await db(deps)
  // a person taken out of service is no longer staff here; they keep the account only if their email is also a customer's
  const fresh = await currentPrincipal(database, principal)
  const acting = await accountPrincipal(database, fresh ?? principal)
  if (!fresh && acting.type === "admin") throw new ApiError("unauthorized", "Sign in to continue")
  return makeCtx(database, acting, { now: deps.now?.() })
}

/** The context for queue handlers and crons: a system principal with every scope, logged as `system`. */
export async function ctxForJob(organizationId: string, deps: CtxDeps = {}): Promise<Ctx> {
  return makeCtx(await db(deps), systemPrincipal(organizationId), { now: deps.now?.() })
}

/**
 * The context for the anonymous checkout: the `public` principal with the `checkout` scope, in Trailhead's organization (the
 * oldest, and today the only one). `passId` is the pass being bought, which is the only one `passes.activate` will accept.
 */
export async function ctxForCheckout(passId?: string, deps: CtxDeps = {}): Promise<Ctx> {
  const database = await db(deps)
  const [org] = await database.select({ id: s.organization.id }).from(s.organization).orderBy(asc(s.organization.createdAt)).limit(1)
  if (!org) throw new ApiError("unprocessable", "No organization is set up")
  return makeCtx(database, { kind: "public", id: "checkout", organizationId: org.id, scopes: ["checkout"], ...(passId ? { passId } : {}) }, { now: deps.now?.(), clientIp: deps.clientIp })
}

/**
 * The context for the quote page: the `public` principal in the organization the quote belongs to, carrying the quote's id. `callApi` lets it call only the handlers
 * marked `own-quote`, and only for that quote. The caller verifies the token first; this never does. Null when no such quote exists.
 */
export async function ctxForQuote(quoteId: string, deps: CtxDeps = {}): Promise<Ctx | null> {
  const database = await db(deps)
  const [row] = await database.select({ org: s.quote.organizationId }).from(s.quote).where(eq(s.quote.id, quoteId))
  if (!row) return null
  return makeCtx(database, { kind: "public", id: "checkout", organizationId: row.org, scopes: ["checkout"], quoteId }, { now: deps.now?.(), clientIp: deps.clientIp })
}

/**
 * The context for the unsubscribe page: the `public` principal in the organization the customer belongs to, carrying the customer's id. `callApi` lets it call only the handlers marked
 * `own-unsubscribe`, and only for that customer. The caller verifies the token first; this never does. Null when no such customer exists.
 */
export async function ctxForUnsubscribe(customerId: string, deps: CtxDeps = {}): Promise<Ctx | null> {
  const database = await db(deps)
  const [row] = await database.select({ org: s.customer.organizationId }).from(s.customer).where(eq(s.customer.id, customerId))
  if (!row) return null
  return makeCtx(database, { kind: "public", id: "checkout", organizationId: row.org, scopes: ["checkout"], unsubscribeCustomerId: customerId }, { now: deps.now?.(), clientIp: deps.clientIp })
}

/**
 * The context for the pay page: the `public` principal in the organization the invoice belongs to (read off the invoice itself, since
 * the signed link has already proved the id is real), carrying the invoice's id. `callApi` lets it call only the handlers marked
 * `own-invoice`, and only for that invoice. The caller verifies the token first; this never does. Null when no such invoice exists.
 */
export async function ctxForInvoice(invoiceId: string, deps: CtxDeps = {}): Promise<Ctx | null> {
  const database = await db(deps)
  const [row] = await database.select({ org: s.invoice.organizationId }).from(s.invoice).where(eq(s.invoice.id, invoiceId))
  if (!row) return null
  return makeCtx(database, { kind: "public", id: "checkout", organizationId: row.org, scopes: ["checkout"], invoiceId }, { now: deps.now?.(), clientIp: deps.clientIp })
}
