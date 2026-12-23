import "server-only"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { jevPickDays, jevPickTime } from "@/api/v1/jev/handlers"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { jevAvailable } from "@/lib/jev/door"
import { reportError } from "@/lib/sentry/report"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/**
 * The admin's two questions to Jev (docs/JEV.md): `{ ask: "time", ... }` for New job, `{ ask: "days", visitIds }` for Unscheduled. A route and not a server action because the browser runs a page's server
 * actions one at a time: a slow answer from Jev would hold up the Add job pressed after it. Not found while Jev is off. A failure answers its status and no words: the screen keeps the engine's times.
 */
export async function POST(request: Request): Promise<Response> {
  if (!jevAvailable()) return new Response(null, { status: 404 })
  try {
    const ctx = await ctxFromSession()
    if (ctx.principal.kind !== "person" || ctx.principal.type !== "admin") return new Response(null, { status: 403 })
    const { ask, ...input } = (await request.json()) as Record<string, unknown>
    if (ask === "time") return Response.json(await callApi(ctx, jevPickTime, input))
    if (ask === "days") return Response.json(await callApi(ctx, jevPickDays, input))
    return new Response(null, { status: 422 })
  } catch (error) {
    if (error instanceof ApiError) return new Response(null, { status: error.status })
    if (error instanceof SyntaxError) return new Response(null, { status: 422 })
    reportError(error, "jev")
    return new Response(null, { status: 500 })
  }
}
