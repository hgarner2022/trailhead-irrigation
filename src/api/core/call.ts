import "server-only"
import { and, eq, gt, sql } from "drizzle-orm"
import type { z } from "zod"
import * as s from "@/db/schema"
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

export const RATE_LIMIT_PER_MINUTE = 120

const WRITES = new Set(["POST", "PATCH", "DELETE"])

function allowed(ctx: Ctx, handler: Handler): boolean {
  const visitor = ctx.principal
  // The pay page's visitor holds one invoice's signed link: it reaches the handlers marked for that invoice and nothing else, not even the checkout's.
  if (visitor.kind === "public") return visitor.invoiceId ? handler.checkout === "own-invoice" : Boolean(handler.checkout)
  if (hasScope(ctx.principal, handler.scope)) return true
  const p = ctx.principal
  // A customer who came in by one visit's link reaches only the handlers marked for that, and `callApi` checks the id below.
  if (p.kind === "person" && p.onlyVisitId) return Boolean(handler.visitLink && p.type === "customer" && p.customerId)
  return Boolean(handler.customerSelf && p.kind === "person" && p.type === "customer" && p.customerId)
}

/** The email a checkout call names, if any (`passes.create` carries it under `customer`). */
function emailIn(input: unknown): string | undefined {
  const email = (input as { customer?: { email?: unknown } } | null)?.customer?.email
  return typeof email === "string" ? email : undefined
}

async function checkRate(ctx: Ctx, input: unknown) {
  const p = ctx.principal
  // The anonymous checkout is limited per client address and per email, in memory (public-rate.ts).
  if (p.kind === "public") {
    if (!publicCallAllowed(ctx.clientIp, emailIn(input), ctx.now)) throw new ApiError("rate_limited", "Too many requests. Wait a minute and try again.", [{ path: "reason", message: "slow-down" }])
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

/**
 * The one way a handler runs, in process or over HTTPS: scope, input schema,
 * rate limit, idempotency on writes, the handler, the output schema (so a
 * handler can never leak a field the schema does not name), and one `api_call`
 * row saying who made the call.
 */
export async function callApi<I extends z.ZodObject, O extends z.ZodType>(
  ctx: Ctx,
  handler: Handler<I, O>,
  input: unknown,
): Promise<z.infer<O>> {
  const started = Date.now()
  let status = 200
  try {
    if (!allowed(ctx, handler)) throw new ApiError("forbidden", `This call needs the ${handler.scope} scope`)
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
    if (visitor.kind === "person" && visitor.onlyVisitId && (parsed.data as { id?: string }).id !== visitor.onlyVisitId) throw new ApiError("forbidden", "This link opens one visit only")
    await checkRate(ctx, parsed.data)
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
