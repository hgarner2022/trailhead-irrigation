import "server-only"
import { createDocument } from "zod-openapi"
import { z } from "zod"
import { ErrorBody } from "../openapi"
import { PUBLIC_BODY_MAX_BYTES, PUBLIC_EMAIL_PER_MINUTE, PUBLIC_IP_PER_MINUTE } from "./limits"
import { PUBLIC_TOOLS } from "./tools"

const RateLimited = ErrorBody.extend({ error: ErrorBody.shape.error.extend({ retry_after_seconds: z.number().int().optional().describe("Seconds to wait before trying again; also sent as the Retry-After header.") }) })

/** OpenAPI 3.1 for the public subset: each tool as `{GET|POST} /api/public/v1/{name}`, no authentication. */
export function publicOpenapiDocument() {
  const paths: Record<string, Record<string, unknown>> = {}
  for (const h of PUBLIC_TOOLS) {
    const reads = h.method === "GET"
    paths[`/v1/${h.name}`] = {
      [h.method.toLowerCase()]: {
        operationId: h.name,
        summary: h.summary,
        security: [],
        requestParams: reads && Object.keys(h.input.shape).length ? { query: h.input } : {},
        ...(!reads ? { requestBody: { content: { "application/json": { schema: h.input } } } } : {}),
        responses: {
          [String(h.status ?? 200)]: { description: "Success.", content: { "application/json": { schema: h.output } } },
          "400": { description: "The input did not match the schema.", content: { "application/json": { schema: ErrorBody } } },
          "404": { description: "Not found, or the public endpoint is closed.", content: { "application/json": { schema: ErrorBody } } },
          "422": { description: "A rule refuses it (a time taken, an address out of area).", content: { "application/json": { schema: ErrorBody } } },
          "429": { description: "A limit was reached; wait `retry_after_seconds`.", content: { "application/json": { schema: RateLimited } } },
        },
      },
    }
  }
  return createDocument({
    openapi: "3.1.0",
    info: {
      title: "Trailhead booking, public",
      version: "1.0.0",
      description: [
        "What the Trailhead online booking form does, for an agent acting for a customer: no key is needed.",
        "The same tools are an MCP server at /api/public/mcp.",
        `Limits: ${PUBLIC_IP_PER_MINUTE} tool calls a minute per address and ${PUBLIC_EMAIL_PER_MINUTE} per email, 4 held times per caller and 30 in all, 3 bookings an hour per email and per address, bodies up to ${PUBLIC_BODY_MAX_BYTES} bytes.`,
        "Errors are `{ error: { code, message, issues? } }`; a rate limit adds `retry_after_seconds`.",
      ].join(" "),
    },
    servers: [{ url: "/api/public" }],
    paths: paths as never,
  })
}
