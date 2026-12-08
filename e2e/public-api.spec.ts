import { APP_ORIGIN } from "./harness/env.mjs"
import { expect, test } from "./fixtures"

// The public endpoint for agents is built and switched off (APP_PUBLIC_API is not set in e2e/harness/env.mjs). Off, it is not found, and nothing the website serves mentions it.
const PATHS = ["/api/public/mcp", "/api/public/openapi.json", "/api/public/v1/public.services", "/api/public/v1/schedule.slots"]

test("with the flag off the public endpoint is not found, to a read and to a booking call", async ({ request }) => {
  for (const path of PATHS) {
    expect((await request.get(`${APP_ORIGIN}${path}`)).status(), `GET ${path}`).toBe(404)
    // the OpenAPI document is read-only: Next itself answers a POST there
    if (!path.endsWith("openapi.json")) expect((await request.post(`${APP_ORIGIN}${path}`, { data: {} })).status(), `POST ${path}`).toBe(404)
  }
})

test("no marketing page, sitemap, llms.txt, pricing.md or robots.txt mentions the public endpoint", async ({ request }) => {
  for (const path of ["/", "/sprinkler-repair", "/pricing", "/season-pass", "/book", "/sitemap.xml", "/llms.txt", "/pricing.md", "/robots.txt"]) {
    const response = await request.get(`${APP_ORIGIN}${path}`)
    expect(response.status(), path).toBe(200)
    const body = await response.text()
    expect(body, path).not.toMatch(/api\/public|public\/mcp|public\.services/)
  }
})
