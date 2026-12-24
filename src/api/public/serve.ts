import "server-only"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
import { db } from "@/db"
import type { Database } from "@/db/types"
import { ctxForCheckout } from "@/lib/admin/api-ctx"
import { loadBrakeLimits } from "@/lib/settings/server/booking-limits"
import { publicApiEnabled } from "@/lib/flags"
import { drainAfter } from "@/lib/queue/drain-after"
import { reportError } from "@/lib/sentry/report"
import { clientIpFrom } from "@/app/(checkout)/season-pass/checkout/client-ip"
import { callApi } from "../core/call"
import type { Ctx } from "../core/context"
import { ApiError } from "../core/errors"
import type { AnyHandler } from "../core/handler"
import { endpointAllowed, errorBody, PUBLIC_BODY_MAX_BYTES, retryAfterSeconds, tooBig } from "./limits"
import { PUBLIC_TOOLS, toolByName } from "./tools"

export interface PublicDeps {
  database?: () => Database
  now?: () => Date
}

const json = (body: unknown, status: number, extra: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...extra } })

/** What every public path answers while `APP_PUBLIC_API` is off: the same not-found as any address that does not exist, before anything is read or written. */
export const publicNotFound = () => json({ error: { code: "not_found", message: "Not found" } }, 404)

const failure = (error: unknown, tool?: string): Response => {
  if (error instanceof ApiError) return json(errorBody(error), error.status, error.code === "rate_limited" ? { "retry-after": String(retryAfterSeconds(error)) } : {})
  console.error("public api error", tool, error)
  reportError(error, "public-api", { tool: tool ?? "" })
  return json({ error: { code: "internal", message: "Something went wrong" } }, 500)
}

/** The body as text, refused past the cap whether the length is declared or only found out by reading. */
async function boundedText(request: Request): Promise<string> {
  const declared = Number(request.headers.get("content-length") ?? "0")
  if (declared > PUBLIC_BODY_MAX_BYTES) throw tooBig()
  const text = await request.text()
  if (new TextEncoder().encode(text).length > PUBLIC_BODY_MAX_BYTES) throw tooBig()
  return text
}

type Gate = { ctx: Ctx; text: string } | { response: Response }

/** Everything every public request meets first, in order: the flag, the address's request limit, the body cap, then the anonymous context. */
async function gate(request: Request, deps: PublicDeps, withBody: boolean): Promise<Gate> {
  if (!publicApiEnabled()) return { response: publicNotFound() }
  const clientIp = clientIpFrom(request.headers)
  const now = deps.now?.() ?? new Date()
  const { publicRequestsPerCallerPerMinute } = await loadBrakeLimits(deps.database ?? db)
  if (!endpointAllowed(clientIp, now, publicRequestsPerCallerPerMinute)) return { response: failure(new ApiError("rate_limited", "Too many requests. Wait a minute and try again.", [{ path: "reason", message: "slow-down" }])) }
  try {
    const text = withBody ? await boundedText(request) : ""
    return { ctx: await ctxForCheckout(undefined, { database: deps.database, now: deps.now, clientIp }), text }
  } catch (error) {
    return { response: failure(error) }
  }
}

const result = (value: unknown, isError = false) => ({ ...(isError ? { isError: true } : {}), content: [{ type: "text" as const, text: JSON.stringify(value) }] })

/** One MCP tool per public tool, each running through `callApi` as the anonymous principal, so the same scope, input check, rate brake and rules apply as for the booking form. */
export function createPublicMcpServer(ctx: Ctx, list: readonly AnyHandler[] = PUBLIC_TOOLS) {
  const server = new McpServer(
    { name: "trailhead-booking", version: "1.0.0" },
    { instructions: "Trailhead Lawn & Irrigation, Northern Colorado. These tools do what the online booking form does: list services, check a ZIP is served, see open days and exact times, hold a time while booking, book, and check a booking by its key and email. Send the same `clientKey` to schedule.hold and bookings.create. Answers with code rate_limited carry retry_after_seconds." },
  )
  for (const h of list) {
    server.registerTool(
      h.name,
      { description: h.summary, inputSchema: h.input.shape, annotations: { readOnlyHint: h.method === "GET", destructiveHint: false, idempotentHint: h.method === "GET" } },
      async (args: unknown) => {
        try {
          const out = await callApi(ctx, h, args)
          if (h.method !== "GET") drainAfter()
          return result(out)
        } catch (error) {
          if (error instanceof ApiError) return result(errorBody(error), true)
          console.error("public mcp tool error", h.name, error)
          reportError(error, "public-mcp", { tool: h.name })
          return result({ error: { code: "internal", message: "Something went wrong" } }, true)
        }
      },
    )
  }
  return server
}

/** The public MCP endpoint (streamable HTTP, stateless, no key). */
export async function handlePublicMcp(request: Request, deps: PublicDeps = {}): Promise<Response> {
  const gated = await gate(request, deps, request.method === "POST")
  if ("response" in gated) return gated.response
  const server = createPublicMcpServer(gated.ctx)
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  try {
    const forwarded = request.method === "POST" ? new Request(request.url, { method: "POST", headers: request.headers, body: gated.text }) : request
    return await transport.handleRequest(forwarded)
  } finally {
    void server.close()
  }
}

/** One public tool over plain HTTP: GET with a query for the reads, POST with a JSON body for the writes. The answer and the errors are the MCP tool's. */
export async function handlePublicCall(request: Request, name: string, deps: PublicDeps = {}): Promise<Response> {
  const gated = await gate(request, deps, request.method === "POST")
  if ("response" in gated) return gated.response
  const tool = toolByName(name)
  if (!tool) return publicNotFound()
  if (request.method !== tool.method) return json({ error: { code: "invalid", message: `Use ${tool.method} for ${tool.name}` } }, 405, { allow: tool.method })
  try {
    let input: Record<string, unknown> = Object.fromEntries(new URL(request.url).searchParams)
    if (request.method === "POST" && gated.text) {
      let parsed: unknown
      try {
        parsed = JSON.parse(gated.text)
      } catch {
        throw new ApiError("invalid", "The request body must be a JSON object")
      }
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new ApiError("invalid", "The request body must be a JSON object")
      input = { ...input, ...(parsed as Record<string, unknown>) }
    }
    const out = await callApi(gated.ctx, tool, input)
    if (tool.method !== "GET") drainAfter()
    return json(out, tool.status ?? 200)
  } catch (error) {
    return failure(error, tool.name)
  }
}
