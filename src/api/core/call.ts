import "server-only"
import { and, eq, gt, sql } from "drizzle-orm"
import type { z } from "zod"
import * as s from "@/db/schema"
import { currentPrincipal } from "@/lib/auth/current"
import { hasScope, logApiCall } from "@/lib/auth/principal"
import { CONTACT_NOBODY_REASON, isContactBlocked } from "@/lib/contact-nobody"
import { resolvePassJob } from "@/lib/pass/server/resolve"
import { reportError } from "@/lib/sentry/report"
import type { Ctx } from "./context"
import { SYSTEM_ID } from "./context"
import { ApiError } from "./errors"
import type { Handler } from "./handler"
import { hashRequest, withIdempotency } from "./idempotency"
import { publicCallAllowed } from "./public-rate"
import { loadBrakeLimits } from "@/lib/settings/server/booking-limits"
import { isTechPrincipal } from "@/lib/auth/visible-visits"
import { assertTechRefs, isTech, loadVisibleScope } from "../v1/visible"

export const RATE_LIMIT_PER_MINUTE = 120

const WRITES = new Set(["POST", "PATCH", "DELETE"])

function allowed(ctx: Ctx, handler: Handler): boolean {
  const visitor = ctx.principal
  // A tech holds the write scope, but what they may call is the handler's own `tech` policy (closed when it has none); the records are checked below.
  // (`hasScope` still has to know the role: a person with no role holds nothing.)
  if (isTechPrincipal(visitor)) return hasScope(visitor, "read") && handler.tech !== undefined && handler.tech !== "deny"
  // The pay page's visitor holds one invoice's signed link: it reaches the handlers marked for that invoice and nothing else, not even the checkout's.
  if (visitor.kind === "public") {
    if (visitor.invoiceId) return handler.checkout === "own-invoice"
    if (visitor.quoteId) return handler.checkout === "own-quote"
    if (visitor.unsubscribeCustomerId) return handler.checkout === "own-unsubscribe"
    // the anonymous checkout reaches the handlers marked for it, never the ones bound to one invoice or one quote
    return handler.checkout === true || handler.checkout === "own-pass"
  }
  if (hasScope(ctx.principal, handler.scope)) return true
  const p = ctx.principal
  // A customer who came in by one visit's link reaches only the handlers marked for that, and `callApi` checks the id below.
  if (p.kind === "person" && p.onlyVisitId) return Boolean(handler.visitLink && p.type === "customer" && p.customerId)
  return Boolean(handler.customerSelf && p.kind === "person" && p.type === "customer" && p.customerId)
}

/** The email a checkout call names, if any (`passes.create` carries it under `customer`, the booking calls under `contact`, `requests.create` at the top). */
function emailIn(input: unknown): string | undefined {
  const given = input as { customer?: { email?: unknown }; contact?: { email?: unknown }; email?: unknown } | null
  const email = given?.customer?.email ?? given?.contact?.email ?? given?.email
  return typeof email === "string" ? email : undefined
}

async function checkRate(ctx: Ctx, input: unknown) {
  const p = ctx.principal
  // The anonymous checkout is limited per client address and per email, in memory (public-rate.ts).
  if (p.kind === "public") {
    if (!publicCallAllowed(ctx.clientIp, emailIn(input), ctx.now, await loadBrakeLimits(() => ctx.db, ctx.organizationId))) throw new ApiError("rate_limited", "Too many requests. Wait a minute and try again.", [{ path: "reason", message: "slow-down" }])
    return
  }
  if (p.kind !== "api-key" || p.id === SYSTEM_ID) return
  const since = new Date(Date.now() - 60_000)
  const [row] = await ctx.db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.apiCall)
    .where(and(eq(s.apiCall.principalId, p.id), gt(s.apiCall.at, since)))
  if ((row?.n ?? 0) >= RATE_LIMIT_PER_MINUTE) throw new ApiError("rate_limited", `More than ${RATE_LIMIT_PER_MINUTE} requests a minute`)
}

const current = new WeakMap<Ctx, Promise<Ctx | null>>()

/**
 * The context with the caller as the database has them now (`currentPrincipal`): read once per context, which is once per request (a
 * page that makes twenty calls with one context asks once). A person who no longer works here is `unauthorized`.
 */
export async function currentCtx(ctx: Ctx): Promise<Ctx> {
  let fresh = current.get(ctx)
  if (!fresh) {
    fresh = currentPrincipal(ctx.db, ctx.principal).then((p) => (p === null ? null : p === ctx.principal ? ctx : { ...ctx, principal: p }))
    current.set(ctx, fresh)
  }
  const out = await fresh
  if (!out) throw new ApiError("unauthorized", "Sign in to continue")
  // the refreshed context is its own answer, so a nested call does not ask again
  if (out !== ctx && !current.has(out)) current.set(out, Promise.resolve(out))
  return out
}

/**
 * The one way a handler runs, in process or over HTTPS: scope, input schema,
 * rate limit, idempotency on writes, the handler, the output schema (so a
 * handler can never leak a field the schema does not name), and one `api_call`
 * row saying who made the call.
 */
export async function callApi<I extends z.ZodObject, O extends z.ZodType>(
  given: Ctx,
  handler: Handler<I, O>,
  input: unknown,
): Promise<z.infer<O>> {
  const started = Date.now()
  let status = 200
  let ctx = given
  try {
    // Who the caller is TODAY, not at sign-in: a person taken out of service is refused, a changed role applies at once (`currentCtx`).
    ctx = await currentCtx(given)
    if (!allowed(ctx, handler)) throw new ApiError("forbidden", isTech(ctx) ? "This is for an admin" : `This call needs the ${handler.scope} scope`)
    const parsed = handler.input.safeParse(input ?? {})
    if (!parsed.success)
      throw new ApiError(
        "invalid",
        "The input did not match the schema",
        parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      )
    const visitor = ctx.principal
    if (visitor.kind === "public" && handler.checkout === "own-pass") {
      // The pass is its job; the principal's pass id and the call's id may each be the job id or an old pass id, so the resolved jobs are compared.
      const wanted = (parsed.data as { id?: string }).id
      const mine = visitor.passId ? await resolvePassJob(ctx.db, ctx.organizationId, visitor.passId) : null
      const asked = wanted ? await resolvePassJob(ctx.db, ctx.organizationId, wanted) : null
      if (!mine || !asked || mine.id !== asked.id) throw new ApiError("forbidden", "This call is only for the pass being bought")
    }
    if (visitor.kind === "public" && handler.checkout === "own-invoice" && (!visitor.invoiceId || (parsed.data as { id?: string }).id !== visitor.invoiceId))
      throw new ApiError("forbidden", "This call is only for the invoice being paid")
    if (visitor.kind === "public" && handler.checkout === "own-quote" && (!visitor.quoteId || (parsed.data as { id?: string }).id !== visitor.quoteId))
      throw new ApiError("forbidden", "This call is only for the quote being read")
    if (visitor.kind === "public" && handler.checkout === "own-unsubscribe" && (!visitor.unsubscribeCustomerId || (parsed.data as { id?: string }).id !== visitor.unsubscribeCustomerId))
      throw new ApiError("forbidden", "This call is only for the customer whose link was opened")
    if (visitor.kind === "person" && visitor.onlyVisitId && (parsed.data as { id?: string }).id !== visitor.onlyVisitId) throw new ApiError("forbidden", "This link opens one visit only")
    await checkRate(ctx, parsed.data)
    // A tech sees only the visits assigned to them and what belongs to those visits: read their scope fresh before the handler (`visible.ts`).
    // Then every record the input names must be inside it, or the call answers not found before the handler has read or written anything.
    if (isTech(ctx)) {
      await loadVisibleScope(ctx)
      if (typeof handler.tech === "object") await assertTechRefs(ctx, handler.tech.refs(parsed.data))
    }
    const run = async () => handler.output.parse(await handler.run(ctx, parsed.data)) as z.infer<O>
    if (ctx.idempotencyKey && WRITES.has(handler.method))
      return await withIdempotency(ctx.db, ctx.organizationId, ctx.principal.id, ctx.idempotencyKey, hashRequest(handler.name, parsed.data), run, handler.returnsSecret)
    return await run()
  } catch (caught) {
    // Practice mode refused a charge or a checkout: the office sees why, and it is not a fault.
    const error = isContactBlocked(caught) ? new ApiError("conflict", CONTACT_NOBODY_REASON) : caught
    status = error instanceof ApiError ? error.status : 500
    // Only a fault is reported (a 5xx); validation, not found, unauthorized and the like are the handler answering as designed.
    if (status >= 500) reportError(error, "callApi", { handler: handler.name, requestId: ctx.requestId })
    throw error
  } finally {
    await logApiCall(ctx.db, ctx.principal, {
      method: handler.method,
      path: handler.path,
      status,
      durationMs: Date.now() - started,
      idempotencyKey: ctx.idempotencyKey,
    })
  }
}

/**
 * A load made of several reads, admitted and logged as ONE call (the admin's data load, `getLiveAdminData`): who the caller is today, the
 * read scope, one rate check, a tech's scope read once, the reads themselves (run by `load`, each through `readWithin` or one of the list
 * handlers' own whole-list loaders), a fault reported, and one `api_call` row saying who read it. `callApi` once per read did each of
 * these once per read, and once per page of a list.
 */
export async function composedRead<T>(given: Ctx, path: string, load: (ctx: Ctx, scope: Awaited<ReturnType<typeof loadVisibleScope>>) => Promise<T>): Promise<T> {
  const started = Date.now()
  let status = 200
  let ctx = given
  try {
    ctx = await currentCtx(given)
    if (!hasScope(ctx.principal, "read")) throw new ApiError("forbidden", "This call needs the read scope")
    await checkRate(ctx, {})
    return await load(ctx, await loadVisibleScope(ctx))
  } catch (error) {
    status = error instanceof ApiError ? error.status : 500
    if (status >= 500) reportError(error, "callApi", { handler: path, requestId: ctx.requestId })
    throw error
  } finally {
    await logApiCall(ctx.db, ctx.principal, { method: "GET", path, status, durationMs: Date.now() - started })
  }
}

/**
 * One read inside a `composedRead`: the handler's own admission (its scope, its `tech` policy and the records a tech's input names), its
 * input schema, its run and its output schema, exactly as `callApi` does them, without the rate check, the tech's scope re-read and the
 * `api_call` row, which the load does once for all its reads. Only for a GET handler, and only for a caller with the read scope (never
 * the public checkout or a customer, whose own gates live in `callApi`).
 */
export async function readWithin<I extends z.ZodObject, O extends z.ZodType>(given: Ctx, handler: Handler<I, O>, input: unknown): Promise<z.infer<O>> {
  const ctx = await currentCtx(given)
  if (handler.method !== "GET" || !hasScope(ctx.principal, "read") || !allowed(ctx, handler)) throw new ApiError("forbidden", isTech(ctx) ? "This is for an admin" : `This call needs the ${handler.scope} scope`)
  const parsed = handler.input.safeParse(input ?? {})
  if (!parsed.success) throw new ApiError("invalid", "The input did not match the schema", parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })))
  if (isTech(ctx) && typeof handler.tech === "object") await assertTechRefs(ctx, handler.tech.refs(parsed.data))
  return handler.output.parse(await handler.run(ctx, parsed.data)) as z.infer<O>
}
